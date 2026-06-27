import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, ScanCommand, DeleteItemCommand } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);
const tableName = "ShoppingList";

interface SlackPayload {
    actions: Array<{
        action_id: string;
        value: string;
    }>;
    response_url: string;
}

export const lambda_handler = async (event: any): Promise<any> => {
    try {
        const body = event.body || "";
        // Slack sends form urlencoded body (X-WWW-Form-Urlencoded)
        const params = new URLSearchParams(body);
        
        const command = params.get("command");
        const payloadStr = params.get("payload");

        if (command !== null) {
            return await handleShowList();
        } else if (payloadStr !== null) {
            const payload: SlackPayload = JSON.parse(payloadStr);
            const action = payload.actions[0];
            
            if (action.action_id === "delete_item") {
                const itemName = action.value;
                return await handleDeleteItem(itemName, payload.response_url);
            }
        }

        return {
            statusCode: 200,
            body: "Invalid Request"
        };
    } catch (error: any) {
        console.error("Error in handler:", error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: error.message })
        };
    }
};

async function handleShowList() {
    const response = await docClient.send(new ScanCommand({
        TableName: tableName
    }));
    const items = response.Items || [];

    if (items.length === 0) {
        return {
            statusCode: 200,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                response_type: "ephemeral",
                text: "🛒 買い物リストは空っぽです！"
            })
        };
    }

    const blocks = [
        {
            type: "header",
            text: {
                type: "plain_text",
                text: "🛒 現在の買い物リスト（残り3日以内）",
                emoji: true
            }
        },
        {
            type: "divider"
        }
    ];

    for (const item of items) {
        const itemName = item.item_name;
        blocks.push({
            type: "section",
            text: {
                type: "mrkdwn",
                text: `• *${itemName}*`
            },
            accessory: {
                type: "button",
                text: {
                    type: "plain_text",
                    text: "購入（消去）",
                    emoji: true
                },
                style: "primary",
                value: itemName,
                action_id: "delete_item"
            }
        });
    }

    return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            response_type: "ephemeral",
            blocks: blocks
        })
    };
}

async function handleDeleteItem(itemName: string, responseUrl: string) {
    await docClient.send(new DeleteItemCommand({
        TableName: tableName,
        Key: {
            item_name: itemName
        }
    }));

    return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            replace_original: "true",
            text: `✅ *${itemName}* をリストから削除しました！`
        })
    };
}
