import { SkillBuilders, HandlerInput, RequestHandler, ErrorHandler } from 'ask-sdk-core';
import { Response } from 'ask-sdk-model';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';

const ddbClient = new DynamoDBClient({});
const ddbDocClient = DynamoDBDocumentClient.from(ddbClient);
const TABLE_NAME = 'ShoppingList';

// スキル起動時 (open online list) のハンドラー
const LaunchRequestHandler: RequestHandler = {
  canHandle(handlerInput: HandlerInput): boolean {
    return handlerInput.requestEnvelope.request.type === 'LaunchRequest';
  },
  handle(handlerInput: HandlerInput): Response {
    const speakOutput = 'Welcome to online list. You can add items by saying, add eggs and milk.';
    return handlerInput.responseBuilder
      .speak(speakOutput)
      .reprompt(speakOutput)
      .getResponse();
  },
};

// アイテム追加インテントのハンドラー
const AddShoppingListIntentHandler: RequestHandler = {
  canHandle(handlerInput: HandlerInput): boolean {
    const request = handlerInput.requestEnvelope.request;
    return (
      request.type === 'IntentRequest' &&
      request.intent.name === 'AddShoppingListIntent'
    );
  },
  async handle(handlerInput: HandlerInput): Promise<Response> {
    const request = handlerInput.requestEnvelope.request;
    
    if (request.type !== 'IntentRequest') {
      return handlerInput.responseBuilder
        .speak('Invalid intent request.')
        .getResponse();
    }

    const slots = request.intent.slots;
    const rawInput = slots?.rawQuery?.value || '';
    
    // 「and」, 「,」, 「と」, 「、」, および空白で分割
    const items = rawInput.split(/(?:\s+and\s+|[,\s、と]+)/i);
    const nowInSeconds = Math.floor(Date.now() / 1000);
    const ttlInSeconds = nowInSeconds + 3 * 24 * 60 * 60; // 3日後

    const addedItems: string[] = [];

    for (const item of items) {
      const trimmed = item.trim();
      if (!trimmed) continue;

      try {
        await ddbDocClient.send(
          new PutCommand({
            TableName: TABLE_NAME,
            Item: {
              item_name: trimmed,
              ttl: ttlInSeconds,
              createdAt: nowInSeconds,
            },
          })
        );
        addedItems.push(trimmed);
      } catch (error) {
        console.error(`Failed to add item: ${trimmed}`, error);
      }
    }

    let speakOutput = "I couldn't add anything to your shopping list.";
    if (addedItems.length > 0) {
      speakOutput = `Added ${addedItems.join(', ')} to your shopping list.`;
    }

    return handlerInput.responseBuilder
      .speak(speakOutput)
      .getResponse();
  },
};

// エラーハンドラー
const CustomErrorHandler: ErrorHandler = {
  canHandle(): boolean {
    return true;
  },
  handle(handlerInput: HandlerInput, error: Error): Response {
    console.error(`Error handled: ${error.message}`, error);
    const speakOutput = 'Sorry, I had trouble doing what you asked. Please try again.';
    return handlerInput.responseBuilder
      .speak(speakOutput)
      .reprompt(speakOutput)
      .getResponse();
  },
};

export const handler = SkillBuilders.custom()
  .addRequestHandlers(
    LaunchRequestHandler,
    AddShoppingListIntentHandler
  )
  .addErrorHandlers(CustomErrorHandler)
  .lambda();
