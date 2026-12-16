import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function MarkdownView({ markdown }: { markdown: string }) {
  return (
    <div className="md-body" data-testid="markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ node, ...props }) => {
            void node;
            return <a {...props} target="_blank" rel="noreferrer noopener" />;
          },
          table: ({ node, ...props }) => {
            void node;
            return (
              <div className="md-table">
                <table {...props} />
              </div>
            );
          },
          img: ({ node, alt, ...props }) => {
            void node;
            // eslint-disable-next-line @next/next/no-img-element
            return <img alt={alt ?? ""} loading="lazy" {...props} />;
          },
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
