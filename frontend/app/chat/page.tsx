"use client";
import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { chatApi } from "@/services/api";
import { toast } from "sonner";
import { Send, MessageSquare, Bot, User, ExternalLink, Plus, Loader2 } from "lucide-react";

export default function ChatPage() {
  const qc = useQueryClient();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [streaming, setStreaming] = useState(false);

  const { data: conversations } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => chatApi.conversations().then((r) => r.data),
  });

  const sendMut = useMutation({
    mutationFn: (message: string) =>
      chatApi.sendMessage({ conversation_id: conversationId || undefined, message }),
    onMutate: (message) => {
      const tempUserMsg = { id: Date.now(), role: "user", content: message, created_at: new Date().toISOString(), sources: [] };
      setMessages((prev) => [...prev, tempUserMsg]);
      setInput("");
      setStreaming(true);
    },
    onSuccess: (res) => {
      const assistantMsg = res.data;
      // If this is a new conversation, extract its ID from previous message
      setMessages((prev) => [...prev, assistantMsg]);
      setStreaming(false);
      if (!conversationId) {
        qc.invalidateQueries({ queryKey: ["conversations"] });
      }
    },
    onError: (err: any) => {
      setStreaming(false);
      toast.error(err?.response?.data?.detail || "Failed to send message");
    },
  });

  const loadConversation = (conv: any) => {
    setConversationId(conv.id);
    setMessages(conv.messages || []);
  };

  const startNew = () => {
    setConversationId(null);
    setMessages([]);
  };

  const handleSend = () => {
    if (!input.trim() || streaming) return;
    sendMut.mutate(input.trim());
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const suggestedQuestions = [
    "What is our vacation policy?",
    "How do I submit an expense report?",
    "What are the interview best practices?",
    "What benefits does the company offer?",
  ];

  return (
    <div className="flex h-full overflow-hidden">
      {/* Sidebar */}
      <div className="w-64 bg-white border-r border-gray-200 flex flex-col flex-shrink-0">
        <div className="p-4 border-b border-gray-100">
          <button
            onClick={startNew}
            className="w-full flex items-center gap-2 bg-violet-600 text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-violet-700"
          >
            <Plus className="w-4 h-4" /> New Conversation
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {conversations?.map((conv: any) => (
            <button
              key={conv.id}
              onClick={() => loadConversation(conv)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors mb-0.5 ${
                conversationId === conv.id ? "bg-violet-50 text-violet-700" : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <div className="font-medium truncate">{conv.title || "New chat"}</div>
              <div className="text-xs text-gray-400 mt-0.5">{conv.messages?.length || 0} messages</div>
            </button>
          ))}
          {!conversations?.length && (
            <div className="text-center py-6 text-xs text-gray-400">No conversations yet</div>
          )}
        </div>
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center gap-3">
          <div className="p-2 bg-violet-100 rounded-lg">
            <Bot className="w-5 h-5 text-violet-600" />
          </div>
          <div>
            <h1 className="font-semibold text-gray-900">HR Assistant</h1>
            <p className="text-xs text-gray-500">Powered by your HR knowledge base</p>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-10">
              <Bot className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h2 className="font-semibold text-gray-900 mb-1">How can I help you?</h2>
              <p className="text-gray-500 text-sm mb-6">Ask me anything about HR policies, procedures, or company information.</p>
              <div className="grid grid-cols-2 gap-2 max-w-lg mx-auto">
                {suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    onClick={() => { setInput(q); }}
                    className="text-left text-sm bg-white border border-gray-200 hover:border-violet-300 rounded-lg px-3 py-2.5 text-gray-600 hover:text-violet-600 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg: any, i: number) => (
            <div key={msg.id || i} className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                msg.role === "user" ? "bg-violet-600 text-white" : "bg-gray-100 text-gray-600"
              }`}>
                {msg.role === "user" ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div className={`max-w-2xl ${msg.role === "user" ? "items-end" : "items-start"} flex flex-col`}>
                <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-violet-600 text-white rounded-tr-sm"
                    : "bg-white border border-gray-200 text-gray-800 rounded-tl-sm"
                }`}>
                  {msg.content}
                </div>
                {msg.sources?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.sources.map((src: any, j: number) => (
                      <span key={j} className="flex items-center gap-1 text-xs bg-violet-50 text-violet-700 px-2 py-1 rounded-full">
                        <ExternalLink className="w-3 h-3" />
                        {src.doc_title}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {streaming && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                <Bot className="w-4 h-4 text-gray-600" />
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl rounded-tl-sm px-4 py-3">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="bg-white border-t border-gray-200 p-4">
          <div className="flex gap-2 max-w-4xl mx-auto">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder="Ask about HR policies, benefits, interview processes..."
              className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || streaming}
              className="bg-violet-600 hover:bg-violet-700 text-white p-2.5 rounded-xl disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
