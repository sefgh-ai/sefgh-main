'use client'

import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { CopyIcon, CheckIcon, ArrowsOutIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import 'highlight.js/styles/github-dark.css'
import './syntax.css'
import { isInlineCode, textOf } from '@/lib/markdown/inline-code'

function CodeBlock({ inline, className, children, source, language, onOpenInCanvas, ...props }) {
  const [copied, setCopied] = useState(false)
  // `children` are the highlighter's spans, which stringify as [object Object].
  const codeString = source.replace(/\n$/, '')
  
  const handleCopy = () => {
    navigator.clipboard.writeText(codeString)
    setCopied(true)
    toast.success('Code copied!')
    setTimeout(() => setCopied(false), 2000)
  }

  const handleOpenInCanvas = () => {
    if (onOpenInCanvas) {
      onOpenInCanvas(codeString, language)
    }
  }

  if (inline) {
    return (
      <code className="rounded-[6px] bg-muted px-1.5 py-0.5 font-mono text-[0.86em] text-foreground" {...props}>
        {children}
      </code>
    )
  }

  return (
    <div className="relative my-4 overflow-hidden rounded-xl border border-border bg-background dark:bg-matte-void">
      {/* Header */}
      <div className="flex min-h-10 items-center justify-between border-b border-border bg-card py-1 pl-4 pr-1.5">
        <div className="flex items-center gap-2">
          {language && (
            <span className="text-xs font-medium text-muted-foreground">
              {language}
            </span>
          )}
        </div>
        {/* Always shown: a hover-only copy button does not exist on touch. */}
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-quiet hover:bg-muted hover:text-foreground"
            onClick={handleCopy}
            aria-label={copied ? 'Copied' : 'Copy code'}
          >
            {copied ? <CheckIcon className="h-4 w-4 text-success" aria-hidden="true" /> : <CopyIcon className="h-4 w-4" aria-hidden="true" />}
          </Button>
          {onOpenInCanvas && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-quiet hover:bg-muted hover:text-foreground"
              onClick={handleOpenInCanvas}
              title="Open in Canvas"
              aria-label="Open in Canvas"
            >
              <ArrowsOutIcon className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      
      {/* Code content. There is no <pre> around it, so it keeps its own line
          breaks; github-dark's plate and 3px padding give way to the block's. */}
      <div className="overflow-x-auto">
        <code className={`${className} block w-max min-w-full whitespace-pre !p-4 font-mono text-[13px] leading-[1.65] dark:!bg-transparent`} {...props}>
          {children}
        </code>
      </div>
    </div>
  )
}

export function MarkdownRenderer({ content, className = '', onOpenInCanvas, urlTransform }) {
  return (
    <div className={`prose prose-sm dark:prose-invert max-w-none break-words ${className}`}>
      <ReactMarkdown
        urlTransform={urlTransform}
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
        // Customize code blocks
        code({ node, inline, className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || '')
          const language = match ? match[1] : null
          
          return (
            <CodeBlock
              inline={isInlineCode({ inline, node, className })}
              className={className}
              source={textOf(node)}
              language={language}
              onOpenInCanvas={onOpenInCanvas}
              {...props}
            >
              {children}
            </CodeBlock>
          )
        },
        // Customize links
        a({ node, children, ...props }) {
          return (
            <a
              className="text-link underline decoration-input underline-offset-4 transition-colors duration-150 hover:text-foreground hover:decoration-current"
              target="_blank"
              rel="noopener noreferrer"
              {...props}
            >
              {children}
            </a>
          )
        },
        // Customize headings
        h1({ node, children, ...props }) {
          return (
            <h1 className="mb-3 mt-7 text-2xl font-bold first:mt-0" {...props}>
              {children}
            </h1>
          )
        },
        h2({ node, children, ...props }) {
          return (
            <h2 className="mb-2 mt-7 text-xl font-semibold first:mt-0" {...props}>
              {children}
            </h2>
          )
        },
        h3({ node, children, ...props }) {
          return (
            <h3 className="mb-1.5 mt-5 text-lg font-semibold first:mt-0" {...props}>
              {children}
            </h3>
          )
        },
        // Customize lists
        ul({ node, children, ...props }) {
          return (
            <ul className="my-3 list-outside list-disc space-y-1.5 pl-5 marker:text-quiet" {...props}>
              {children}
            </ul>
          )
        },
        ol({ node, children, ...props }) {
          return (
            <ol className="my-3 list-outside list-decimal space-y-1.5 pl-6 marker:text-quiet" {...props}>
              {children}
            </ol>
          )
        },
        // Customize blockquotes
        blockquote({ node, children, ...props }) {
          return (
            <blockquote
              className="my-4 border-l-2 border-input pl-4 text-muted-foreground"
              {...props}
            >
              {children}
            </blockquote>
          )
        },
        // Customize tables
        table({ node, children, ...props }) {
          return (
            <div className="my-4 overflow-x-auto rounded-xl border border-border">
              <table className="min-w-full border-collapse text-sm" {...props}>
                {children}
              </table>
            </div>
          )
        },
        th({ node, children, ...props }) {
          return (
            <th className="bg-background px-3.5 py-2.5 text-left text-xs font-medium text-muted-foreground dark:bg-matte-void" {...props}>
              {children}
            </th>
          )
        },
        td({ node, children, ...props }) {
          return (
            <td className="border-t border-border px-3.5 py-2.5 align-top" {...props}>
              {children}
            </td>
          )
        },
        // Customize paragraphs
        p({ node, children, ...props }) {
          // Check if paragraph contains block-level elements that should not be nested in <p>
          // This includes code blocks, which render as <div> elements
          const hasBlockElements = node?.children?.some(child => {
            if (child.type === 'element') {
              // Check for code elements (both inline and block)
              if (child.tagName === 'code' || child.tagName === 'pre') {
                // Block code has className with language-*
                const hasLanguageClass = child.properties?.className?.some(
                  cls => cls.startsWith('language-')
                )
                return hasLanguageClass
              }
              // Also check for other block elements
              return ['div', 'section', 'article', 'aside'].includes(child.tagName)
            }
            return false
          })
          
          // If it contains block elements, render as fragment to avoid invalid HTML nesting
          if (hasBlockElements) {
            return <div className="my-2 leading-relaxed">{children}</div>
          }
          
          return (
            <p className="my-2 leading-relaxed" {...props}>
              {children}
            </p>
          )
        },
        // Customize pre (prevent double wrapping with CodeBlock)
        pre({ node, children, ...props }) {
          // Just pass through children since CodeBlock handles the wrapper
          return <>{children}</>
        },
      }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
