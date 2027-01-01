import { useEffect, useRef } from 'react'
import { ArrowUp } from 'lucide-react'
import { useReviewStore } from '../store/reviewStore'
import { API_BASE_URL, getApiRequestHeaders } from '../api/reviewApi'
import MessageText from './MessageText'

const STARTERS = ['What should I fix first?', 'Explain this code in plain words', 'How would I test this?']

/** Reads a server-sent event stream, calling back with the whole text so far. */
async function readReply(response: Response, onText: (text: string) => void) {
  const reader = response.body?.getReader()
  if (!reader) return
  const decoder = new TextDecoder()
  let text = ''
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    buffer += decoder.decode(value, { stream: true }).replace(/\r/g, '')
    // Events end with a blank line. Several data: lines in one event are one
    // piece of text with line breaks.
    for (let end = buffer.indexOf('\n\n'); end !== -1; end = buffer.indexOf('\n\n')) {
      const data = buffer.slice(0, end).split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).replace(/^ /, ''))
        .join('\n')
      buffer = buffer.slice(end + 2)
      if (data === '[DONE]') return
      text += data
    }
    onText(text)
  }
}

export default function ChatPanel() {
  const { messages, draft, busy, error } = useReviewStore((s) => s.chat)
  const { code, review, updateChat } = useReviewStore()
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => { if (messages.length) endRef.current?.scrollIntoView({ block: 'end' }) }, [messages, error])

  const send = async (text: string) => {
    if (!text.trim() || busy) return
    updateChat({ messages: [...messages, { role: 'user', content: text }], draft: '', busy: true, error: null })
    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: await getApiRequestHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          message: text,
          code,
          issues: review?.issues ?? [],
          // Stay within the server's history limits.
          chat_history: messages.slice(-20).map((m) => ({ ...m, content: m.content.slice(0, 8000) })),
        }),
      })
      if (!response.ok) throw new Error(String(response.status))
      let reply = ''
      await readReply(response, (content) => {
        reply = content
        updateChat({ messages: [...messages, { role: 'user', content: text }, { role: 'assistant', content }] })
      })
      if (!reply) throw new Error('empty reply')
    } catch {
      // Put the question back so it can be sent again.
      updateChat((chat) => ({
        messages,
        draft: chat.draft ? `${text}\n${chat.draft}` : text,
        error: 'No answer came back. Your question is still in the box below.',
      }))
    } finally {
      updateChat({ busy: false })
    }
  }

  const waiting = busy && messages.at(-1)?.role === 'user'

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4" role="log" aria-label="Conversation">
        {messages.length === 0 && !busy && (
          <div>
            <h2 className="text-lg font-bold text-white">Ask the AI about your code</h2>
            <p className="mt-1 text-sm text-neutral-300">Answers use the code in the editor and your latest review.</p>
            <div className="mt-4 flex flex-col items-start gap-2">
              {STARTERS.map((question) => (
                <button key={question} onClick={() => void send(question)} className="rounded-lg border border-neutral-700 px-3 py-1.5 text-left text-sm text-neutral-200 hover:bg-neutral-800">{question}</button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, i) => (
          <div key={i} className={message.role === 'user' ? 'ml-8 rounded-xl bg-neutral-800 px-3.5 py-2.5' : ''}>
            <p className="sr-only">{message.role === 'user' ? 'You' : 'AI'}</p>
            <div className="text-neutral-100 md:text-sm md:leading-relaxed"><MessageText text={message.content} /></div>
          </div>
        ))}
        {waiting && (
          <div role="status" className="space-y-2">
            <span className="sr-only">Writing an answer</span>
            <div className="skeleton h-4 w-11/12" />
            <div className="skeleton h-4 w-2/3" />
          </div>
        )}
        {error && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-900 bg-red-950 p-3 text-sm text-red-200">
            {error}
            <button onClick={() => void send(draft)} className="btn-secondary flex-shrink-0 px-3 py-1.5">Retry</button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void send(draft) }} className="flex items-end gap-2 border-t border-neutral-800 p-3">
        <textarea
          value={draft}
          onChange={(e) => updateChat({ draft: e.target.value })}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
            e.preventDefault()
            void send(draft)
          }}
          placeholder="Ask the AI a question"
          aria-label="Your question"
          rows={Math.min(5, draft.split('\n').length)}
          maxLength={8000}
          className="field resize-none"
        />
        <button type="submit" disabled={!draft.trim() || busy} aria-label="Send" className="btn-primary px-3"><ArrowUp size={20} aria-hidden="true" /></button>
      </form>
    </div>
  )
}
