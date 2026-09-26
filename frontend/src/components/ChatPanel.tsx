import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User } from 'lucide-react'
import { useReviewStore } from '../store/reviewStore'
import { API_BASE_URL, getApiRequestHeaders } from '../api/reviewApi'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ChatPanelProps {
  isGlobalMode?: boolean;
  intelligence?: Record<string, unknown> | null;
}

export default function ChatPanel({ isGlobalMode = false, intelligence = null }: ChatPanelProps) {
  const { code, review, darkMode } = useReviewStore()
  const greeting = isGlobalMode 
    ? "Hi! I am your AI Tech Lead. Ask me anything about the repository's architecture, flow, or business logic."
    : "Hi! I am CodeSpectra AI. You can ask me follow-up questions about this code or the review I just provided."
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: 'assistant', content: greeting }])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSend = async () => {
    if (!input.trim() || isLoading) return

    const userMessage: ChatMessage = { role: 'user', content: input }
    setMessages(prev => [...prev, userMessage])
    setInput('')
    setIsLoading(true)

    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: await getApiRequestHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          message: userMessage.content,
          code: isGlobalMode ? "" : code,
          issues: isGlobalMode ? [] : (review?.issues || []),
          chat_history: messages.slice(1), // exclude initial greeting
          intelligence: isGlobalMode ? intelligence : null,
          is_global_mode: isGlobalMode
        })
      })

      if (!response.ok) throw new Error('Network response was not ok')

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let assistantMessage = ''
      let buffer = ''
      let sawDone = false

      setMessages(prev => [...prev, { role: 'assistant', content: '' }])

      if (reader) {
        while (!sawDone) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })

          // Extract complete SSE lines. Keep any partial trailing line in the buffer.
          let newlineIndex = buffer.indexOf('\n')
          while (newlineIndex !== -1) {
            const line = buffer.slice(0, newlineIndex).replace(/\r$/, '')
            buffer = buffer.slice(newlineIndex + 1)

            if (line.startsWith('data: ')) {
              const data = line.slice(6)
              if (data === '[DONE]') {
                sawDone = true
                break
              }
              assistantMessage += data
              setMessages(prev => {
                const newArr = [...prev]
                newArr[newArr.length - 1] = {
                  ...newArr[newArr.length - 1],
                  content: assistantMessage,
                }
                return newArr
              })
            }
            newlineIndex = buffer.indexOf('\n')
          }
        }
      }

    } catch (error) {
      console.error(error)
      setMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' }])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${msg.role === 'assistant' ? 'bg-primary-500 text-white' : 'bg-gray-700 text-white'}`}>
              {msg.role === 'assistant' ? <Bot size={16} /> : <User size={16} />}
            </div>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
              msg.role === 'user' 
                ? 'bg-primary-600 text-white' 
                : darkMode ? 'bg-gray-800 text-gray-200' : 'bg-gray-100 text-gray-800'
            }`}>
              {msg.content}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-primary-500 text-white flex items-center justify-center flex-shrink-0">
              <Bot size={16} />
            </div>
            <div className={`rounded-2xl px-4 py-3 flex items-center gap-1 ${darkMode ? 'bg-gray-800' : 'bg-gray-100'}`}>
               <span className="w-1.5 h-1.5 rounded-full bg-gray-500 animate-bounce" style={{ animationDelay: '0ms' }} />
               <span className="w-1.5 h-1.5 rounded-full bg-gray-500 animate-bounce" style={{ animationDelay: '150ms' }} />
               <span className="w-1.5 h-1.5 rounded-full bg-gray-500 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className={`p-3 border-t ${darkMode ? 'border-gray-800 bg-[#080812]' : 'border-gray-200 bg-white'}`}>
        <div className={`flex items-center gap-2 rounded-xl pr-1.5 pl-3 py-1.5 border ${darkMode ? 'bg-gray-900 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask about the code..."
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="w-8 h-8 rounded-lg bg-primary-500 text-white flex items-center justify-center disabled:opacity-50 hover:bg-primary-600 transition-colors"
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
