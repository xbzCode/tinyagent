import MCPClient from "./MCPClient";
import Agent from "./Agent";
import path from "path";
import EmbeddingRetriever from "./EmbeddingRetriever";
import fs from "fs";
import { logTitle } from "./utils";
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import XLSX from 'xlsx';
const outPath = path.join(process.cwd(), 'output');
// const model = 'Qwen3-235B-A22B'
const model = process.env.OPENAI_MODEL || 'qwen-plus'

// const embeddingRetriever = new EmbeddingRetriever("bge-m3-1880215680413794305");
const embeddingRetriever = new EmbeddingRetriever(process.env.EMBEDDING_MODEL || "text-embedding-v3");
const knowledgeDir = path.join(process.cwd(), 'knowledge');

const fileMCP = new MCPClient("mcp-server-file", "npx", ['-y', '@modelcontextprotocol/server-filesystem', outPath]);


async function retrieveContext(prompt: string) {
    // 根据任务和数量，从embeddingRetriever中检索上下文
    const context = (await embeddingRetriever.retrieve(prompt, 3)).join('\n');
    // 打印上下文
    logTitle('CONTEXT');
    console.log(context);
    // 返回上下文
    return context
}

// 初始化 embeddingRetriever
async function initEmbeddingRetriever() {
    const files = fs.readdirSync(knowledgeDir);
    for await (const file of files) {
        if (file.endsWith('xlsx') || file.endsWith('csv')) {
            const workbook = XLSX.readFile(path.join(knowledgeDir, file));
            for await (const sheetName of workbook.SheetNames) {
                const content = XLSX.utils.sheet_to_csv(workbook.Sheets[sheetName]);
                await embeddingRetriever.embedDocument(content)
            }
        } else {
            const content = fs.readFileSync(path.join(knowledgeDir, file), 'utf-8');
            await embeddingRetriever.embedDocument(content)
        }
    }
}

async function main() {
    await initEmbeddingRetriever()
    createServer()
}
main()

function createServer() {
    // 创建 Express 应用
    const app = express();
    const port = 3000;

    // 允许跨域请求
    app.use(cors());
    // 中间件
    app.use(express.json());
    // 自定义中间件示例
    const loggerMiddleware = (req: Request, res: Response, next: NextFunction) => {
        console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
        next();
    };
    app.use(loggerMiddleware);


    // 路由定义
    app.get('/api/chat', async (req: Request, res: Response) => {
        const { prompt } = req.query;
        if (!prompt) {
            res.status(400).json({ message: 'not prompt!' });
            return
        };
        // RAG
        const context = await retrieveContext(prompt as string);

        // Agent
        const agent = new Agent(model, [fileMCP], '', context);
        await agent.init();
        const response = await agent.invoke(prompt as string);
        res.status(200).json({ data: response });
        await agent.close();
    });
    // 新增 SSE 接口
    app.get('/api/chat-stream', async (req: Request, res: Response) => {
        // 设置 SSE 响应头
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        const { prompt } = req.query;
        if (!prompt) {
            res.status(400).json({ message: 'not prompt!' });
            return;
        }

        // RAG
        const context = await retrieveContext(prompt as string);

        // Agent
        const agent = new Agent(model, [fileMCP], '', context);
        await agent.init();

        // 保存原始的 process.stdout.write
        const originalStdoutWrite = process.stdout.write;

        // 重写 process.stdout.write 以发送 SSE 事件
        process.stdout.write = (chunk: any) => {
            const utf8Chunk = chunk.toString('utf-8');
            res.write(`data: ${utf8Chunk}

`);
            return true;
        };

        try {
            await agent.invoke(prompt as string);
        } catch (error) {
            console.error('Agent invoke error:', error);
            res.write(`data: ${JSON.stringify({ error: 'Agent invoke error' })}

`);
        } finally {
            // 恢复原始的 process.stdout.write
            process.stdout.write = originalStdoutWrite;
            await agent.close();
            // 结束响应
            res.end();
        }
    });
    // 错误处理中间件
    app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
        console.error(err.stack);
        res.status(500).json({ message: 'Something went wrong!' });
    });

    // 启动服务器
    app.listen(port, () => {
        console.log(`Server is running on http://localhost:${port}`);
    });
}