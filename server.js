
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs-extra');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const archiver = require('archiver');
const { GoogleGenAI, Modality, Type } = require('@google/genai');
const dotenv = require('dotenv');
const { OAuth2Client } = require('google-auth-library');
const webpush = require('web-push');
const http = require('http');
const { WebSocketServer } = require('ws');
const url = require('url');
const { Pool } = require('pg');

dotenv.config();
const app = express();
const PORT = process.env.PORT || 3000;

const LOCAL_STORE_PATH = path.join(__dirname, 'local_store');
const ADMIN_EMAIL = "hmrsmartuoitc@gmail.com";

// --- PostgreSQL Setup ---
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

// --- Web Push Setup ---
const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
const vapidSubject = process.env.VAPID_SUBJECT;

if (vapidPublicKey && vapidPrivateKey && vapidSubject) {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    console.log("Web Push VAPID keys configured.");
} else {
    console.warn("Web Push VAPID keys are not configured in .env file. Push notifications will be disabled.");
}

// --- Pre-flight Setup ---
fs.ensureDirSync(LOCAL_STORE_PATH);

const initDB = async () => {
    try {
        const schemaPath = path.join(__dirname, 'schema.sql');
        if (fs.existsSync(schemaPath)) {
            const schemaSql = fs.readFileSync(schemaPath, 'utf8');
            await pool.query(schemaSql);
            console.log("Database schema initialized.");
        } else {
            console.warn("schema.sql not found. Assuming database is already set up.");
        }
        
        const settingsRes = await pool.query("SELECT * FROM app_settings WHERE key = 'global'");
        if (settingsRes.rowCount === 0) {
            await pool.query("INSERT INTO app_settings (key, value) VALUES ($1, $2)", ['global', JSON.stringify({
                enableScanner: true,
                enableGenerator: true,
                enableChatbot: true,
                enableWorkflows: true,
                enableMessaging: true,
                enableStore: true
            })]);
        }
        
        console.log("Database initialized successfully.");
    } catch (err) {
        console.error("Error initializing database:", err);
    }
};

initDB();

app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'local_store')));

// Block direct HTTP access to server files and dotfiles
app.use((req, res, next) => {
    const reqPath = req.path.toLowerCase();
    const blockedFiles = ['/server.js', '/package.json', '/package-lock.json', '/bun.lock', '/schema.sql', '/vite.config.ts', '/tsconfig.json'];
    if (reqPath.startsWith('/.') || blockedFiles.includes(reqPath)) {
        return res.status(404).send('Not found');
    }
    next();
});

const upload = multer({ dest: 'uploads/' });

// --- API Routes ---

// Admin Settings
app.get('/api/admin/settings', async (req, res) => {
    try {
        const { adminEmail } = req.query;
        if (adminEmail !== ADMIN_EMAIL) return res.status(403).send('Forbidden');
        const result = await pool.query("SELECT value FROM app_settings WHERE key = 'global'");
        res.json(result.rows[0]?.value || {});
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.post('/api/admin/settings', async (req, res) => {
    try {
        const { adminEmail, settings } = req.body;
        if (adminEmail !== ADMIN_EMAIL) return res.status(403).send('Forbidden');
        await pool.query("INSERT INTO app_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", ['global', JSON.stringify(settings)]);
        res.json({ success: true });
    } catch (error) {
        res.status(500).send('Server error');
    }
});

// Notifications
app.get('/api/notifications', async (req, res) => {
    try {
        const { userId } = req.query;
        if (!userId) return res.status(400).send('User ID required');
        const result = await pool.query('SELECT * FROM notifications WHERE "userId" = $1 ORDER BY timestamp DESC LIMIT 50', [userId]);
        res.json(result.rows);
    } catch (error) {
        console.error('Error fetching notifications:', error);
        res.status(500).send('Server error');
    }
});

app.post('/api/notifications/mark-read', async (req, res) => {
    try {
        const { userId } = req.body;
        await pool.query('UPDATE notifications SET read = true WHERE "userId" = $1', [userId]);
        res.json({ success: true });
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.get('/api/notifications/vapid-public-key', (req, res) => {
    res.send(process.env.VAPID_PUBLIC_KEY || '');
});

// Employee Data API
app.get('/api/employees', async (req, res) => {
    try {
        const { search, department, position, minSalary, maxSalary, minHireDate, maxHireDate, sortBy, sortOrder } = req.query;
        let query = 'SELECT * FROM empdata WHERE 1=1';
        const params = [];
        let paramCount = 1;

        if (search) {
            query += ` AND (name ILIKE $${paramCount} OR email ILIKE $${paramCount} OR phone ILIKE $${paramCount})`;
            params.push(`%${search}%`);
            paramCount++;
        }

        if (department) {
            query += ` AND department = $${paramCount}`;
            params.push(department);
            paramCount++;
        }

        if (position) {
            query += ` AND position = $${paramCount}`;
            params.push(position);
            paramCount++;
        }

        if (minSalary) {
            query += ` AND salary >= $${paramCount}`;
            params.push(parseFloat(minSalary));
            paramCount++;
        }

        if (maxSalary) {
            query += ` AND salary <= $${paramCount}`;
            params.push(parseFloat(maxSalary));
            paramCount++;
        }

        if (minHireDate) {
            query += ` AND hire_date >= $${paramCount}`;
            params.push(minHireDate);
            paramCount++;
        }

        if (maxHireDate) {
            query += ` AND hire_date <= $${paramCount}`;
            params.push(maxHireDate);
            paramCount++;
        }

        // Safe sorting
        const allowedSortFields = ['name', 'department', 'position', 'salary', 'hire_date'];
        const finalSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'name';
        const finalSortOrder = sortOrder === 'DESC' ? 'DESC' : 'ASC';
        
        query += ` ORDER BY ${finalSortBy} ${finalSortOrder}`;
        
        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (error) {
        console.error('Error fetching employees:', error);
        res.status(500).send('Server error');
    }
});

app.get('/api/employees/filters', async (req, res) => {
    try {
        const deptRes = await pool.query('SELECT DISTINCT department FROM empdata WHERE department IS NOT NULL');
        const posRes = await pool.query('SELECT DISTINCT position FROM empdata WHERE position IS NOT NULL');
        res.json({
            departments: deptRes.rows.map(r => r.department),
            positions: posRes.rows.map(r => r.position)
        });
    } catch (error) {
        res.status(500).send('Server error');
    }
});

// Document Store Items API
app.get('/api/items', async (req, res) => {
    try {
        const { folderId, type, userId } = req.query;
        const parentId = folderId === 'null' || !folderId ? null : folderId;
        let folders = [];
        let documents = [];

        if (parentId) {
             const fRes = await pool.query('SELECT * FROM folders WHERE "parentId" = $1', [parentId]);
             folders = fRes.rows;
        } else {
             const fRes = await pool.query('SELECT * FROM folders WHERE "parentId" IS NULL');
             folders = fRes.rows;
        }

        if (type === 'inbox') {
            const docRes = await pool.query(`SELECT * FROM documents WHERE status = 'In Review'`);
            const allDocsInReview = docRes.rows;
            const workflowIds = [...new Set(allDocsInReview.map(d => d.workflowTemplateId).filter(Boolean))];
            let workflowDocs = [];
            if (workflowIds.length > 0) {
                const placeholders = workflowIds.map((_, i) => `$${i + 1}`).join(',');
                const wfRes = await pool.query(`SELECT * FROM workflows WHERE id IN (${placeholders})`, workflowIds);
                const workflowsMap = new Map(wfRes.rows.map(w => [w.id, w]));

                workflowDocs = allDocsInReview.filter(d => {
                    const workflow = workflowsMap.get(d.workflowTemplateId);
                    if (!workflow) return false;
                    const currentStep = workflow.steps.find(s => s.id === d.currentStepId);
                    return currentStep && currentStep.assigneeIds && currentStep.assigneeIds.includes(userId);
                });
            }
            const sentRes = await pool.query(`SELECT * FROM documents WHERE "sentTo" @> $1::jsonb`, [JSON.stringify([{ id: userId }])]);
            const sentDocs = sentRes.rows;
            const allDocsMap = new Map();
            workflowDocs.forEach(d => allDocsMap.set(d.id, d));
            sentDocs.forEach(d => allDocsMap.set(d.id, d));
            documents = Array.from(allDocsMap.values());
        } else {
            if (parentId) {
                const dRes = await pool.query('SELECT * FROM documents WHERE "folderId" = $1 AND "ownerId" = $2', [parentId, userId]);
                documents = dRes.rows;
            } else {
                const dRes = await pool.query('SELECT * FROM documents WHERE "folderId" IS NULL AND "ownerId" = $1', [userId]);
                documents = dRes.rows;
            }
        }
        res.json({ folders, documents });
    } catch (error) {
        res.status(500).send('Server error');
    }
});

// Move/Copy Items
app.post('/api/items/move', async (req, res) => {
    try {
        const { itemIds, targetFolderId } = req.body;
        const destination = targetFolderId === 'null' ? null : targetFolderId;
        
        for (const compositeId of itemIds) {
            const [type, id] = compositeId.split(':');
            if (type === 'folder') {
                await pool.query('UPDATE folders SET "parentId" = $1 WHERE id = $2', [destination, id]);
            } else {
                await pool.query('UPDATE documents SET "folderId" = $1 WHERE id = $2', [destination, id]);
            }
        }
        res.json({ success: true });
    } catch (error) {
        console.error("Move error", error);
        res.status(500).send('Server error');
    }
});

app.post('/api/items/copy', async (req, res) => {
    try {
        const { itemIds, targetFolderId } = req.body;
        const destination = targetFolderId === 'null' ? null : targetFolderId;

        for (const compositeId of itemIds) {
            const [type, id] = compositeId.split(':');
            if (type === 'doc') {
                const docRes = await pool.query('SELECT * FROM documents WHERE id = $1', [id]);
                if (docRes.rowCount > 0) {
                    const doc = docRes.rows[0];
                    const newId = uuidv4();
                    const timestamp = new Date().toISOString();
                    await pool.query(`
                        INSERT INTO documents (id, name, type, "fileType", path, "folderId", "createdAt", "ownerId", "ownerName", status, "sentTo", signatures, history)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
                        [newId, `${doc.name} (Copy)`, doc.type, doc.fileType, doc.path, destination, timestamp, doc.ownerId, doc.ownerName, 'Draft', '[]', '[]', JSON.stringify([{ action: 'created', userId: doc.ownerId, userName: doc.ownerName, timestamp }])]
                    );
                }
            }
        }
        res.json({ success: true });
    } catch (error) {
        console.error("Copy error", error);
        res.status(500).send('Server error');
    }
});

app.patch('/api/documents/:id', async (req, res) => {
    try {
        const { name } = req.body;
        await pool.query('UPDATE documents SET name = $1 WHERE id = $2', [name, req.params.id]);
        res.json({ success: true });
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.patch('/api/folders/:id', async (req, res) => {
    try {
        const { name } = req.body;
        await pool.query('UPDATE folders SET name = $1 WHERE id = $2', [name, req.params.id]);
        res.json({ success: true });
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.get('/api/documents/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const resDb = await pool.query('SELECT * FROM documents WHERE id = $1', [id]);
        if (resDb.rowCount > 0) res.json(resDb.rows[0]);
        else res.status(404).send('Document not found.');
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.post('/api/folders', async (req, res) => {
    try {
        const { name, parentId } = req.body;
        if (!name) return res.status(400).send('Folder name is required.');
        const newFolder = { id: uuidv4(), name, parentId: parentId || null, createdAt: new Date().toISOString() };
        await pool.query(`INSERT INTO folders (id, name, "parentId", "createdAt") VALUES ($1, $2, $3, $4)`, [newFolder.id, newFolder.name, newFolder.parentId, newFolder.createdAt]);
        res.status(201).json(newFolder);
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.post('/api/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).send('No file uploaded.');
        const { folderId, user } = req.body;
        const parsedUser = JSON.parse(user);
        const tempPath = req.file.path;
        const fileId = uuidv4();
        const fileExtension = path.extname(req.file.originalname);
        const newFileName = `${fileId}${fileExtension}`;
        const targetPath = path.join(LOCAL_STORE_PATH, newFileName);
        fs.moveSync(tempPath, targetPath, { overwrite: true });
        const timestamp = new Date().toISOString();
        const newDocument = {
            id: fileId, name: req.file.originalname, type: req.file.mimetype.startsWith('image/') ? 'image' : 'pdf',
            fileType: req.file.mimetype, path: `/uploads/${newFileName}`, folderId: folderId === 'null' ? null : folderId,
            createdAt: timestamp, ownerId: parsedUser.id, ownerName: parsedUser.name, status: 'Draft', sentTo: [], signatures: [],
            workflowInstanceId: null, workflowTemplateId: null, currentStepId: null, history: [{ action: 'created', userId: parsedUser.id, userName: parsedUser.name, timestamp: timestamp }]
        };
        await pool.query(`INSERT INTO documents (id, name, type, "fileType", path, "folderId", "createdAt", "ownerId", "ownerName", status, "sentTo", signatures, "workflowInstanceId", "workflowTemplateId", "currentStepId", history) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`, [newDocument.id, newDocument.name, newDocument.type, newDocument.fileType, newDocument.path, newDocument.folderId, newDocument.createdAt, newDocument.ownerId, newDocument.ownerName, newDocument.status, JSON.stringify(newDocument.sentTo), JSON.stringify(newDocument.signatures), newDocument.workflowInstanceId, newDocument.workflowTemplateId, newDocument.currentStepId, JSON.stringify(newDocument.history)]);
        res.status(201).json(newDocument);
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.delete('/api/documents/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const resDb = await pool.query('SELECT * FROM documents WHERE id = $1', [id]);
        if (resDb.rowCount === 0) return res.status(404).send('Document not found.');
        const doc = resDb.rows[0];
        const filePath = path.join(LOCAL_STORE_PATH, path.basename(doc.path));
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        await pool.query('DELETE FROM documents WHERE id = $1', [id]);
        res.status(200).send('Document deleted.');
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.delete('/api/folders/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const query = `WITH RECURSIVE folder_tree AS (SELECT id FROM folders WHERE id = $1 UNION ALL SELECT f.id FROM folders f JOIN folder_tree ft ON f."parentId" = ft.id) SELECT id FROM folder_tree;`;
        const folderIdsRes = await pool.query(query, [id]);
        if (folderIdsRes.rowCount === 0) return res.status(404).send('Folder not found.');
        const folderIds = folderIdsRes.rows.map(row => row.id);
        const docsRes = await pool.query('SELECT * FROM documents WHERE "folderId" = ANY($1::varchar[])', [folderIds]);
        docsRes.rows.forEach(doc => {
            const filePath = path.join(LOCAL_STORE_PATH, path.basename(doc.path));
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        });
        await pool.query('DELETE FROM documents WHERE "folderId" = ANY($1::varchar[])', [folderIds]);
        await pool.query('DELETE FROM folders WHERE id = $1', [id]);
        res.status(200).send('Folder deleted.');
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.get('/api/workflows', async (req, res) => {
    try {
        const resDb = await pool.query('SELECT * FROM workflows');
        res.json(resDb.rows);
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.post('/api/workflows', async (req, res) => {
    try {
        const { name, steps } = req.body;
        const newWorkflow = { id: uuidv4(), name, steps: steps.map(step => ({ ...step, id: uuidv4() })), createdAt: new Date().toISOString(), isAdHoc: false };
        await pool.query(`INSERT INTO workflows (id, name, steps, "createdAt", "isAdHoc") VALUES ($1, $2, $3, $4, $5)`, [newWorkflow.id, newWorkflow.name, JSON.stringify(newWorkflow.steps), newWorkflow.createdAt, newWorkflow.isAdHoc]);
        res.status(201).json(newWorkflow);
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.post('/api/documents/:id/start-workflow', async (req, res) => {
    try {
        const { id: docId } = req.params;
        const { workflowTemplateId, user, customWorkflow } = req.body;
        const docRes = await pool.query('SELECT * FROM documents WHERE id = $1', [docId]);
        if (docRes.rowCount === 0) return res.status(404).send('Document not found.');
        const doc = docRes.rows[0];
        let workflow;
        if (customWorkflow) {
             workflow = { id: uuidv4(), name: customWorkflow.name, steps: customWorkflow.steps.map(step => ({ ...step, id: uuidv4() })), createdAt: new Date().toISOString(), isAdHoc: true };
             await pool.query(`INSERT INTO workflows (id, name, steps, "createdAt", "isAdHoc") VALUES ($1, $2, $3, $4, $5)`, [workflow.id, workflow.name, JSON.stringify(newWorkflow.steps), newWorkflow.createdAt, newWorkflow.isAdHoc]);
        } else {
            const wfRes = await pool.query('SELECT * FROM workflows WHERE id = $1', [workflowTemplateId]);
            if (wfRes.rowCount === 0) return res.status(404).send('Workflow not found.');
            workflow = wfRes.rows[0];
        }
        const workflowInstanceId = uuidv4();
        const currentStepId = workflow.steps[0].id;
        const updatedHistory = [...doc.history, { action: 'workflow_started', userId: user.id, userName: user.name, timestamp: new Date().toISOString(), details: { workflowName: workflow.name } }];
        await pool.query(`UPDATE documents SET "workflowInstanceId" = $1, "workflowTemplateId" = $2, "currentStepId" = $3, status = $4, history = $5 WHERE id = $6`, [workflowInstanceId, workflow.id, currentStepId, 'In Review', JSON.stringify(updatedHistory), docId]);
        res.status(200).json({ success: true });
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.post('/api/documents/:id/action', async (req, res) => {
    try {
        const { id: docId } = req.params;
        const { action, comment, user } = req.body;
        const docRes = await pool.query('SELECT * FROM documents WHERE id = $1', [docId]);
        const doc = docRes.rows[0];
        const wfRes = await pool.query('SELECT * FROM workflows WHERE id = $1', [doc.workflowTemplateId]);
        const workflow = wfRes.rows[0];
        const currentStepIndex = workflow.steps.findIndex(s => s.id === doc.currentStepId);
        let newStatus = doc.status, newCurrentStepId = doc.currentStepId;
        const newHistory = [...doc.history];
        if (action === 'reject') {
            newStatus = 'Rejected'; newCurrentStepId = null;
            newHistory.push({ action: 'step_rejected', userId: user.id, userName: user.name, timestamp: new Date().toISOString(), details: { stepName: workflow.steps[currentStepIndex].name, comment } });
        } else {
            newHistory.push({ action: 'step_completed', userId: user.id, userName: user.name, timestamp: new Date().toISOString(), details: { stepName: workflow.steps[currentStepIndex].name } });
            if (currentStepIndex + 1 < workflow.steps.length) newCurrentStepId = workflow.steps[currentStepIndex + 1].id;
            else { newStatus = 'Completed'; newCurrentStepId = null; newHistory.push({ action: 'workflow_completed', userId: user.id, userName: user.name, timestamp: new Date().toISOString() }); }
        }
        await pool.query(`UPDATE documents SET status = $1, "currentStepId" = $2, history = $3 WHERE id = $4`, [newStatus, newCurrentStepId, JSON.stringify(newHistory), docId]);
        res.status(200).json({ success: true });
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.post('/api/documents/:id/comment', async (req, res) => {
    try {
        const { id: docId } = req.params;
        const { text, user, recipients } = req.body;
        const docRes = await pool.query('SELECT * FROM documents WHERE id = $1', [docId]);
        const doc = docRes.rows[0];
        const updatedHistory = [...doc.history, { action: 'comment_added', userId: user.id, userName: user.name, timestamp: new Date().toISOString(), details: { text } }];
        let updatedSentTo = [...(doc.sentTo || [])];
        if (recipients) recipients.forEach(r => { if (!updatedSentTo.some(u => u.id === r.id)) updatedSentTo.push(r); });
        await pool.query(`UPDATE documents SET history = $1, "sentTo" = $2 WHERE id = $3`, [JSON.stringify(updatedHistory), JSON.stringify(updatedSentTo), docId]);
        res.status(200).json({ success: true });
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.get('/api/conversations', async (req, res) => {
    try {
        const { userId } = req.query;
        const convRes = await pool.query(`SELECT * FROM conversations WHERE participants @> $1::jsonb`, [JSON.stringify([{ id: userId }])]);
        const conversationsWithDetails = await Promise.all(convRes.rows.map(async conv => {
            const otherParticipant = conv.participants.find(p => p.id !== userId);
            const msgRes = await pool.query(`SELECT * FROM messages WHERE "conversationId" = $1 ORDER BY timestamp DESC LIMIT 1`, [conv.id]);
            const unreadRes = await pool.query(`SELECT COUNT(*) FROM messages WHERE "conversationId" = $1 AND "senderId" != $2 AND NOT ("readBy" @> $3::jsonb)`, [conv.id, userId, JSON.stringify([userId])]);
            return { ...conv, otherParticipant, lastMessage: msgRes.rows[0] || null, unreadCount: parseInt(unreadRes.rows[0].count, 10) };
        }));
        res.json(conversationsWithDetails);
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.post('/api/users/register', async (req, res) => {
    try {
        const newUser = req.body;
        await pool.query(`INSERT INTO users (id, name, email, picture, subscriptions) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email, picture = EXCLUDED.picture`, [newUser.id, newUser.name, newUser.email, newUser.picture, JSON.stringify([])]);
        res.status(200).json({ success: true });
    } catch (error) {
        res.status(500).send('Server error');
    }
});

app.get('/api/users', async (req, res) => {
    try {
        const resDb = await pool.query('SELECT * FROM users');
        res.json(resDb.rows);
    } catch (error) {
        res.status(500).send('Server error');
    }
});

// --- Gemini Server-Side Clients & Helpers ---
let cachedGeminiKey = null;
let cachedAiClient = null;
let cachedLiveAiClient = null;

function getGeminiClients() {
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (!apiKey || apiKey === 'PLACEHOLDER_API_KEY') {
        return { ai: null, liveAi: null };
    }
    if (apiKey !== cachedGeminiKey || !cachedAiClient || !cachedLiveAiClient) {
        cachedGeminiKey = apiKey;
        cachedAiClient = new GoogleGenAI({
            apiKey,
            httpOptions: {
                headers: {
                    'User-Agent': 'aistudio-build',
                },
            },
        });
        cachedLiveAiClient = new GoogleGenAI({
            apiKey,
            apiVersion: 'v1beta',
            httpOptions: {
                headers: {
                    'User-Agent': 'aistudio-build',
                },
            },
        });
    }
    return { ai: cachedAiClient, liveAi: cachedLiveAiClient };
}

const ALLOWED_GEMINI_MODELS = new Set([
    'gemini-4-hydrogen',
    'gemini-4-neon',
    'gemini-4-carbon',
    'gemini-4-argon',
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash',
    'gemini-2.5-flash-image',
    'gemini-3-flash-preview',
    'gemini-4-live',
]);

function sanitizeModelConfig(model, rawConfig) {
    if (!rawConfig || typeof rawConfig !== 'object') return undefined;
    const config = { ...rawConfig };
    if (
        model === 'gemini-4-hydrogen' ||
        model === 'gemini-4-neon' ||
        model === 'gemini-4-argon' ||
        model === 'gemini-4-carbon'
    ) {
        delete config.temperature;
        delete config.topP;
        delete config.topK;
        delete config.candidateCount;
        if (config.thinkingConfig && typeof config.thinkingConfig === 'object') {
            const { thinkingBudget, ...restThinking } = config.thinkingConfig;
            config.thinkingConfig = restThinking;
        }
    }
    return config;
}

function serializeGenerateContentResponse(result) {
    return {
        text: result.text,
        functionCalls: result.functionCalls,
        candidates: result.candidates?.map(c => ({
            content: {
                parts: c.content?.parts?.map(p =>
                    p.text ? { text: p.text } :
                    p.inlineData ? { inlineData: { mimeType: p.inlineData.mimeType, data: p.inlineData.data } } :
                    p
                ) || [],
                role: c.content?.role,
            },
        })) || [],
    };
}

const LIVE_CHATBOT_TOOLS = [{
    functionDeclarations: [
        {
            name: 'navigate_to_app',
            parameters: {
                type: Type.OBJECT,
                description: 'Navigate the user to a specific section and optionally start a task.',
                properties: {
                    app_id: {
                        type: Type.STRING,
                        description: 'The ID of the section to navigate to: scanner, generator, workflow, employees, messaging, home.',
                    },
                    app_params: {
                        type: Type.STRING,
                        description: 'Optional: Specific instruction for the app. For generator: subject. For scanner: "start_camera". For employees: "search term". For messaging: "Name: Message".',
                    },
                    use_context: {
                        type: Type.BOOLEAN,
                        description: 'If true, use the currently viewed item (like an open document) as a context/attachment for the target app.',
                    },
                },
                required: ['app_id'],
            },
        },
        {
            name: 'query_employees',
            parameters: {
                type: Type.OBJECT,
                description: 'Query the employee database with specific filters. Use this when the user asks for personnel records based on criteria like department, position, salary, or join date.',
                properties: {
                    name: { type: Type.STRING, description: 'Partial name match' },
                    department: { type: Type.STRING, description: 'Department name' },
                    position: { type: Type.STRING, description: 'Job title/position' },
                    min_salary: { type: Type.NUMBER, description: 'Minimum salary threshold' },
                    max_salary: { type: Type.NUMBER, description: 'Maximum salary threshold' },
                    min_hire_date: { type: Type.STRING, description: 'Minimum hire date (YYYY-MM-DD)' },
                    max_hire_date: { type: Type.STRING, description: 'Maximum hire date (YYYY-MM-DD)' },
                    sort_by: { type: Type.STRING, description: 'Field to sort by: name, salary, hire_date' },
                    sort_order: { type: Type.STRING, description: 'ASC or DESC' },
                },
            },
        },
        {
            name: 'open_document_store',
            parameters: {
                type: Type.OBJECT,
                description: "Open the user's document store (gallery) where they can see their saved files.",
                properties: {},
            },
        },
    ],
}];

app.post('/api/gemini/generateContent', async (req, res) => {
    const { ai } = getGeminiClients();
    if (!ai) return res.status(412).json({ error: 'AI_NOT_CONFIGURED' });
    try {
        const { model: requestedModel, contents, config: rawConfig } = req.body || {};
        if (!contents) return res.status(400).json({ error: 'contents is required' });
        const model = ALLOWED_GEMINI_MODELS.has(requestedModel) ? requestedModel : 'gemini-4-hydrogen';
        const config = sanitizeModelConfig(model, rawConfig);
        const result = await ai.models.generateContent({ model, contents, config });
        res.json(serializeGenerateContentResponse(result));
    } catch (error) {
        console.error('Gemini generateContent error:', error);
        const status = typeof error.status === 'number' && error.status >= 400 && error.status < 600 ? error.status : 500;
        res.status(status).json({ error: error.message || 'Gemini API request failed' });
    }
});

app.post('/api/gemini/generateContentStream', async (req, res) => {
    const { ai } = getGeminiClients();
    if (!ai) return res.status(412).json({ error: 'AI_NOT_CONFIGURED' });
    try {
        const { model: requestedModel, contents, config: rawConfig } = req.body || {};
        if (!contents) return res.status(400).json({ error: 'contents is required' });
        const model = ALLOWED_GEMINI_MODELS.has(requestedModel) ? requestedModel : 'gemini-4-hydrogen';
        const config = sanitizeModelConfig(model, rawConfig);

        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        if (typeof res.flushHeaders === 'function') res.flushHeaders();

        const stream = await ai.models.generateContentStream({ model, contents, config });
        for await (const chunk of stream) {
            if (res.writableEnded) break;
            const payload = serializeGenerateContentResponse(chunk);
            res.write(`data: ${JSON.stringify(payload)}\n\n`);
        }
        if (!res.writableEnded) {
            res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
            res.end();
        }
    } catch (error) {
        console.error('Gemini generateContentStream error:', error);
        if (!res.headersSent) {
            const status = typeof error.status === 'number' && error.status >= 400 && error.status < 600 ? error.status : 500;
            res.status(status).json({ error: error.message || 'Gemini API stream failed' });
        } else if (!res.writableEnded) {
            res.write(`data: ${JSON.stringify({ error: error.message || 'Gemini API stream failed' })}\n\n`);
            res.end();
        }
    }
});

app.post('/api/auth/google/callback', async (req, res) => {
    const oauth2Client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, 'postmessage');
    try { const { tokens } = await oauth2Client.getToken(req.body.code); res.json(tokens); }
    catch (err) { res.status(500).json({ error: err.message }); }
});

app.use(express.static(path.join(__dirname)));
app.get('*', (req, res) => { res.sendFile(path.join(__dirname, 'index.html')); });

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
const liveWss = new WebSocketServer({ noServer: true });
const clients = new Map();

server.on('upgrade', (request, socket, head) => {
    try {
        const parsedUrl = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
        if (parsedUrl.pathname === '/api/gemini/live') {
            liveWss.handleUpgrade(request, socket, head, (ws) => {
                liveWss.emit('connection', ws, request);
            });
        } else {
            wss.handleUpgrade(request, socket, head, (ws) => {
                wss.emit('connection', ws, request);
            });
        }
    } catch (err) {
        socket.destroy();
    }
});

wss.on('connection', (ws, req) => {
    const userId = new URL(req.url, `ws://${req.headers.host}`).searchParams.get('userId');
    if (userId) {
        clients.set(userId, ws);
        ws.on('close', () => clients.delete(userId));
    } else ws.close();
});

liveWss.on('connection', (clientWs) => {
    const { liveAi } = getGeminiClients();
    if (!liveAi) {
        clientWs.send(JSON.stringify({ type: 'error', code: 'AI_NOT_CONFIGURED', error: 'AI_NOT_CONFIGURED' }));
        clientWs.close();
        return;
    }

    let liveSession = null;
    let isStarting = false;
    let isClosing = false;
    const pendingMessages = [];

    const closeAll = () => {
        if (isClosing) return;
        isClosing = true;
        pendingMessages.length = 0;
        if (liveSession) {
            try { liveSession.close(); } catch (e) {}
            liveSession = null;
        }
        if (clientWs.readyState === 1) {
            try { clientWs.close(); } catch (e) {}
        }
    };

    const forwardToLiveSession = (msg) => {
        if (!liveSession) return;
        if (msg.type === 'audio' && typeof msg.audio === 'string') {
            try {
                liveSession.sendRealtimeInput({
                    audio: {
                        data: msg.audio,
                        mimeType: typeof msg.mimeType === 'string' ? msg.mimeType : 'audio/pcm;rate=16000',
                    },
                });
            } catch (err) {
                console.error('Error sending realtime audio:', err);
            }
        } else if (msg.type === 'toolResponse' && Array.isArray(msg.functionResponses)) {
            try {
                liveSession.sendToolResponse({ functionResponses: msg.functionResponses });
            } catch (err) {
                console.error('Error sending tool response:', err);
            }
        }
    };

    clientWs.on('message', async (rawData) => {
        let msg;
        try {
            msg = JSON.parse(rawData.toString());
        } catch (e) {
            return;
        }

        if (msg.type === 'start' && !liveSession && !isStarting) {
            isStarting = true;
            try {
                const systemInstruction = typeof msg.systemInstruction === 'string' ? msg.systemInstruction : undefined;
                const session = await liveAi.live.connect({
                    model: 'gemini-4-live',
                    config: {
                        responseModalities: [Modality.AUDIO],
                        speechConfig: {
                            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } },
                        },
                        ...(systemInstruction ? { systemInstruction } : {}),
                        tools: LIVE_CHATBOT_TOOLS,
                    },
                    callbacks: {
                        onopen: () => {
                            if (clientWs.readyState === 1) {
                                clientWs.send(JSON.stringify({ type: 'ready' }));
                            }
                        },
                        onmessage: (message) => {
                            if (clientWs.readyState !== 1) return;
                            const parts = message.serverContent?.modelTurn?.parts ?? [];
                            for (const part of parts) {
                                if (part.inlineData?.data) {
                                    clientWs.send(JSON.stringify({ type: 'audio', data: part.inlineData.data }));
                                }
                            }
                            if (message.serverContent?.turnComplete) {
                                clientWs.send(JSON.stringify({ type: 'turnComplete' }));
                            }
                            if (message.serverContent?.interrupted) {
                                clientWs.send(JSON.stringify({ type: 'interrupted' }));
                            }
                            if (message.toolCall?.functionCalls?.length) {
                                clientWs.send(JSON.stringify({ type: 'toolCall', functionCalls: message.toolCall.functionCalls }));
                            }
                        },
                        onerror: (err) => {
                            console.error('Gemini Live session error:', err);
                            if (clientWs.readyState === 1) {
                                clientWs.send(JSON.stringify({ type: 'error', error: err?.message || 'Live session error' }));
                            }
                            closeAll();
                        },
                        onclose: () => {
                            closeAll();
                        },
                    },
                });
                if (isClosing) {
                    try { session.close(); } catch (e) {}
                    return;
                }
                liveSession = session;
                while (pendingMessages.length > 0) {
                    forwardToLiveSession(pendingMessages.shift());
                }
            } catch (err) {
                console.error('Failed to start Gemini Live session:', err);
                if (clientWs.readyState === 1) {
                    clientWs.send(JSON.stringify({ type: 'error', error: err?.message || 'Failed to connect Live API' }));
                }
                closeAll();
            }
            return;
        }

        if (!liveSession) {
            if (isStarting && (msg.type === 'audio' || msg.type === 'toolResponse')) {
                pendingMessages.push(msg);
            }
            return;
        }

        forwardToLiveSession(msg);
    });

    clientWs.on('close', closeAll);
    clientWs.on('error', closeAll);
});

server.listen(PORT, () => { console.log(`Server running on http://localhost:${PORT}`); });
