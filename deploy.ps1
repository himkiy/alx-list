param (
    [Parameter(Mandatory=$true)]
    [string]$S3Bucket,

    [string]$Region = "ap-northeast-1",
    [string]$StackName = "alexa-slack-shopping-list",
    [string]$DeployRoleArn = "arn:aws:iam::861407391072:role/AlexaShoppingListDeployRole"
)

$ErrorActionPreference = "Stop"

Write-Host "=== AWS SAM Deployment Script ===" -ForegroundColor Cyan
Write-Host "S3 Bucket : $S3Bucket"
Write-Host "Region    : $Region"
Write-Host "Stack Name: $StackName"
Write-Host "=================================="

# 1. Check if AWS SAM CLI is installed
Write-Host "Checking if AWS SAM CLI is installed..."
if (-not (Get-Command "sam" -ErrorAction SilentlyContinue)) {
    Write-Error "Error: AWS SAM CLI (sam) was not found in your PATH.`nPlease install it from: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-sam-cli-install.html"
    exit 1
}
Write-Host "SAM CLI is available."

# 2. Check if AWS Credentials are configured
Write-Host "Checking AWS credentials..."
if (Get-Command "aws" -ErrorAction SilentlyContinue) {
    $originalPreference = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    $null = & aws sts get-caller-identity 2>$null
    $exitCode = $LASTEXITCODE
    $ErrorActionPreference = $originalPreference
    if ($exitCode -ne 0) {
        Write-Warning "AWS credentials are not configured or invalid."
        Write-Warning "Please set up your AWS credentials first. You can run:"
        Write-Warning "  aws configure"
        Write-Warning "or set the environment variables."
        exit 1
    }
    Write-Host "AWS credentials verified."
} else {
    Write-Warning "AWS CLI (aws) was not found in your PATH. Skipping credential validation."
    Write-Warning "Ensure AWS credentials are set via environment variables (e.g. AWS_ACCESS_KEY_ID) before SAM deploy runs."
}

# 3. Install packages in src/
Write-Host "Installing dependencies in src/..."
Push-Location src
npm install
$npmExit = $LASTEXITCODE
Pop-Location
if ($npmExit -ne 0) {
    Write-Error "Error: npm install failed."
    exit $npmExit
}

# 4. Build SAM application
Write-Host "Building application with SAM..."
sam build
if ($LASTEXITCODE -ne 0) {
    Write-Error "Error: SAM build failed."
    exit $LASTEXITCODE
}

# 5. Deploy SAM application
Write-Host "Deploying application with SAM..."
sam deploy `
    --stack-name $StackName `
    --s3-bucket $S3Bucket `
    --region $Region `
    --capabilities CAPABILITY_IAM `
    --role-arn $DeployRoleArn `
    --no-confirm-changeset
if ($LASTEXITCODE -ne 0) {
    Write-Error "Error: SAM deploy failed."
    exit $LASTEXITCODE
}

Write-Host "Deployment completed successfully!" -ForegroundColor Green
