import { motion } from 'framer-motion'

export default function LoadingSkeleton() {
  return (
    <div className="space-y-4 p-1">
      {/* Overall score skeleton */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="rounded-2xl border border-gray-100 p-5 overflow-hidden"
      >
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="skeleton h-3 w-24 rounded-full" />
            <div className="skeleton h-10 w-20 rounded-lg" />
            <div className="skeleton h-3 w-16 rounded-full" />
          </div>
          <div className="skeleton w-20 h-20 rounded-full" />
        </div>
      </motion.div>

      {/* Score bars skeleton */}
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="rounded-xl border border-gray-100 p-3 space-y-2">
          <div className="flex justify-between items-center">
            <div className="skeleton h-3 w-28 rounded-full" />
            <div className="skeleton h-3 w-10 rounded-full" />
          </div>
          <div className="skeleton h-2 w-full rounded-full" style={{ animationDelay: `${i * 0.1}s` }} />
        </div>
      ))}

      {/* Loading text */}
      <div className="flex items-center gap-3 py-2">
        <div className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="w-2 h-2 rounded-full bg-primary-400"
              animate={{ y: [0, -8, 0] }}
              transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }}
            />
          ))}
        </div>
        <span className="text-sm text-gray-400">AI is analyzing your code...</span>
      </div>
    </div>
  )
}
