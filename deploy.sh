#!/bin/bash
# deploy.sh
# Usage: ./deploy.sh -b <s3-bucket-name> [-r <region>] [-s <stack-name>]

set -e

# Default values
REGION="ap-northeast-1"
STACK_NAME="alexa-slack-shopping-list"
S3_BUCKET=""

# Parse arguments
while getopts "b:r:s:" opt; do
  case $opt in
    b) S3_BUCKET="$OPTARG" ;;
    r) REGION="$OPTARG" ;;
    s) STACK_NAME="$OPTARG" ;;
    *) echo "Usage: $0 -b <s3-bucket-name> [-r <region>] [-s <stack-name>]" >&2; exit 1 ;;
  esac
done

if [ -z "$S3_BUCKET" ]; then
    echo "Error: S3 bucket name is required."
    echo "Usage: $0 -b <s3-bucket-name> [-r <region>] [-s <stack-name>]"
    exit 1
fi

echo -e "\e[36m=== AWS SAM Deployment Script ===\e[0m"
echo "S3 Bucket: $S3_BUCKET"
echo "Region: $REGION"
echo "Stack Name: $STACK_NAME"
echo "=================================="

# 1. Check if AWS SAM CLI is installed
echo "Checking if AWS SAM CLI is installed..."
if ! command -v sam &> /dev/null; then
    echo "Error: AWS SAM CLI (sam) was not found in your PATH."
    echo "Please install it from: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-sam-cli-install.html"
    exit 1
fi
echo "SAM CLI is available."

# 2. Check if AWS Credentials are configured
echo "Checking AWS credentials..."
if ! aws sts get-caller-identity &> /dev/null; then
    echo -e "\n\e[33mWarning: AWS credentials are not configured or invalid.\e[0m"
    echo -e "\e[33mPlease set up your AWS credentials first. You can run:\e[0m"
    echo -e "\e[33m  aws configure\e[0m"
    echo -e "\e[33mor set the following environment variables:\e[0m"
    echo -e "\e[33m  export AWS_ACCESS_KEY_ID='your_access_key'\e[0m"
    echo -e "\e[33m  export AWS_SECRET_ACCESS_KEY='your_secret_key'\e[0m"
    echo -e "\e[33m  export AWS_DEFAULT_REGION='$REGION'\e[0m\n"
    exit 1
fi
echo "AWS credentials verified."

# 3. Install packages in src/
echo "Installing dependencies in src/..."
cd src
npm install
cd ..

# 4. Build SAM application
echo "Building application with SAM..."
sam build

# 5. Deploy SAM application
echo "Deploying application with SAM..."
sam deploy \
    --stack-name "$STACK_NAME" \
    --s3-bucket "$S3_BUCKET" \
    --region "$REGION" \
    --capabilities CAPABILITY_IAM \
    --no-confirm-changeset

echo -e "\e[32mDeployment completed successfully!\e[0m"
