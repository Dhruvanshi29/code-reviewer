import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User } from 'lucide-react'
import { useReviewStore } from '../store/reviewStore'
import { API_BASE_URL, getApiRequestHeaders } from '../api/reviewApi'
import MessageText from './MessageText'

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
          // Skip the greeting, and stay within the server's history limits.
          chat_history: messages.slice(1).filter(m => m.content).slice(-20).map(m => ({ ...m, content: m.content.slice(0, 8000) })),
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
          buffer += decoder.decode(value, { stream: true }).replace(/\r/g, '')

          // Events end with a blank line. Several data: lines in one event are
          // one piece of text with line breaks.
          let end = buffer.indexOf('\n\n')
          while (end !== -1) {
            const data = buffer.slice(0, end).split('\n')
              .filter((line) => line.startsWith('data:'))
              .map((line) => line.slice(5).replace(/^ /, ''))
              .join('\n')
            buffer = buffer.slice(end + 2)
            if (data === '[DONE]') {
              sawDone = true
              break
            }
            assistantMessage += data
            end = buffer.indexOf('\n\n')
          }
          const content = assistantMessage
          setMessages(prev => [...prev.slice(0, -1), { role: 'assistant', content }])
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
            <div className={`max-w-[85%] min-w-0 rounded-2xl px-4 py-2.5 text-sm ${
              msg.role === 'user' 
                ? 'bg-primary-600 text-white' 
                : darkMode ? 'bg-gray-800 text-gray-200' : 'bg-gray-100 text-gray-800'
            }`}>
              <MessageText text={msg.content} />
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
            aria-label="Message"
            maxLength={8000}
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            aria-label="Send"
            className="w-8 h-8 rounded-lg bg-primary-500 text-white flex items-center justify-center disabled:opacity-50 hover:bg-primary-600 transition-colors"
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
