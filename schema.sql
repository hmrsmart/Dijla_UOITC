
CREATE TABLE IF NOT EXISTS app_settings (
    key VARCHAR PRIMARY KEY,
    value JSONB
);

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR PRIMARY KEY,
    name VARCHAR,
    email VARCHAR,
    picture VARCHAR,
    subscriptions JSONB DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS folders (
    id VARCHAR PRIMARY KEY,
    name VARCHAR,
    "parentId" VARCHAR,
    "createdAt" TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workflows (
    id VARCHAR PRIMARY KEY,
    name VARCHAR,
    steps JSONB,
    "createdAt" TIMESTAMP,
    "isAdHoc" BOOLEAN DEFAULT false
);

CREATE TABLE IF NOT EXISTS documents (
    id VARCHAR PRIMARY KEY,
    name VARCHAR,
    type VARCHAR,
    "fileType" VARCHAR,
    path VARCHAR,
    "folderId" VARCHAR,
    "createdAt" TIMESTAMP,
    "ownerId" VARCHAR,
    "ownerName" VARCHAR,
    status VARCHAR,
    "sentTo" JSONB DEFAULT '[]',
    signatures JSONB DEFAULT '[]',
    "workflowInstanceId" VARCHAR,
    "workflowTemplateId" VARCHAR,
    "currentStepId" VARCHAR,
    history JSONB DEFAULT '[]',
    margins JSONB DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS conversations (
    id VARCHAR PRIMARY KEY,
    participants JSONB,
    "createdAt" TIMESTAMP
);

CREATE TABLE IF NOT EXISTS messages (
    id VARCHAR PRIMARY KEY,
    "conversationId" VARCHAR REFERENCES conversations(id) ON DELETE CASCADE,
    "senderId" VARCHAR,
    text TEXT,
    attachment JSONB,
    timestamp TIMESTAMP,
    "readBy" JSONB DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR PRIMARY KEY,
    "userId" VARCHAR,
    type VARCHAR,
    title VARCHAR,
    body TEXT,
    link VARCHAR,
    read BOOLEAN DEFAULT false,
    timestamp TIMESTAMP
);

CREATE TABLE IF NOT EXISTS empdata (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    department VARCHAR(100),
    position VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(50),
    hire_date DATE,
    salary DECIMAL(12, 2)
);
