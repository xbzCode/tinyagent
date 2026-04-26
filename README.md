### TinyAgent

#### 思路
- MCP Client 负责连接MCP服务器，获取工具列表，调用工具
- ChatOpenAI 负责与OpenAI API进行交互，管理对话消息，调用工具
- Agent 负责初始化MCP Client和ChatOpenAI，处理用户输入，调用工具，返回结果
- ToolCall 负责调用工具，返回结果

User Input + System Prompt + Context => MCP Client (Tiny Agent)
LLM  
MCP Server -> Get Tool List + Get Function List
LLM -> Auto Choose Tool -> Tool Call / Function Call (支持原生函数调用)
Acting Tool / Function 

User Input + LLM Output + Context => Mcp Client => Tool Call => Output

0. CLI ✔
1. Chat LLM
2. Mcp Client
3. Agent To Call 
4. Rag 
5. VectorStore

#### 代码结构

```mermaid
classDiagram
    class Agent {
        +init()
        +close()
        +invoke(prompt: string)
        -mcpClients: MCPClient[]
        -llm: ChatOpenAI
        -model: string
        -systemPrompt: string
        -context: string
    }
    class ChatOpenAI {
        +chat(prompt?: string)
        +appendToolResult(toolCallId: string, toolOutput: string)
        -llm: OpenAI
        -model: string
        -messages: OpenAI.Chat.ChatCompletionMessageParam[]
        -tools: Tool[]
    }
    class MCPClient {
        +init()
        +close()
        +getTools()
        +callTool(name: string, params: Record<string, any>)
        -mcp: Client
        -command: string
        -args: string[]
        -transport: StdioClientTransport
        -tools: Tool[]
    }

    Agent --> MCPClient : uses
    Agent --> ChatOpenAI : interacts with
    ChatOpenAI --> ToolCall : manages
```


