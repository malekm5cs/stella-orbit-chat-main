import { useEffect, useMemo, type RefObject } from "react";

import {
  Conversation as AIConversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import type { ChatMessage } from "@/lib/stella/settings";
import { cn } from "@/lib/utils";

type Props = {
  active: boolean;
  messages: ChatMessage[];
  thinking: boolean;
  notice: string | null;
  input: string;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onInputChange: (value: string) => void;
  onSend: (value: string) => void;
  onInterrupt: () => void;
};

export function Conversation({
  active,
  messages,
  thinking,
  notice,
  input,
  inputRef,
  onInputChange,
  onSend,
  onInterrupt,
}: Props) {
  useEffect(() => {
    if (active && !thinking) inputRef.current?.focus();
  }, [active, thinking, inputRef]);

  const uiMessages = useMemo(
    () =>
      messages.map((message, index) => ({
        id: `message-${index}`,
        role: message.role,
        parts: [{ type: "text" as const, text: message.content }],
      })),
    [messages],
  );

  return (
    <section
      className="stella-chat-panel"
      aria-label="Written conversation with Stella"
      aria-hidden={!active}
      inert={!active}
    >
      <header className="stella-chat-header flex shrink-0 items-center justify-between gap-3 border-b border-hairline px-5 py-4">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.025em] text-foreground">
            Chat with Stella
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">Private, synced, and always here</p>
        </div>
        <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-orb" aria-hidden />
          Chat
        </span>
      </header>

      <AIConversation className="stella-messages min-h-0" aria-live="polite">
        <ConversationContent className="gap-6 px-4 py-5 sm:px-5">
          {uiMessages.length === 0 && !thinking ? (
            <ConversationEmptyState
              className="min-h-48"
              title="What's on your mind?"
              description="Write below. Stella will answer here."
            />
          ) : null}

          {uiMessages.map((message) => (
            <div key={message.id} className="stella-chat-message flex flex-col">
              <div
                className={cn(
                  "mb-1.5 flex items-center gap-2 px-1 text-[11px] uppercase tracking-[0.14em] text-muted-foreground",
                  message.role === "user" && "justify-end",
                )}
              >
                {message.role === "assistant" ? (
                  <span className="size-1.5 rounded-full bg-orb" aria-hidden />
                ) : null}
                <span>{message.role === "assistant" ? "Stella" : "You"}</span>
              </div>
              <Message from={message.role} className="max-w-full">
                <MessageContent
                  className={cn(
                    "max-w-[92%] text-[15px] leading-relaxed",
                    message.role === "user"
                      ? "rounded-[18px_4px_18px_18px] bg-foreground px-4 py-3 text-background group-[.is-user]:bg-foreground group-[.is-user]:text-background"
                      : "group-[.is-assistant]:bg-transparent group-[.is-assistant]:px-0 group-[.is-assistant]:py-0",
                  )}
                >
                  {message.parts.map((part, index) =>
                    part.type === "text" ? (
                      <MessageResponse key={index} className="stella-message-response">
                        {part.text}
                      </MessageResponse>
                    ) : null,
                  )}
                </MessageContent>
              </Message>
            </div>
          ))}

          {thinking ? (
            <div className="stella-chat-message flex items-center gap-3 px-1" role="status">
              <span className="size-1.5 rounded-full bg-orb" aria-hidden />
              <Shimmer className="text-xs font-medium uppercase tracking-[0.14em]">
                Stella is thinking
              </Shimmer>
            </div>
          ) : null}

          {notice ? (
            <p
              className="stella-chat-message rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm leading-relaxed text-foreground"
              role="alert"
            >
              {notice}
            </p>
          ) : null}
        </ConversationContent>
        <ConversationScrollButton
          className="border-hairline bg-background text-foreground"
          aria-label="Scroll to latest message"
        />
      </AIConversation>

      <PromptInput
        onSubmit={(message, event) => {
          event.preventDefault();
          if (!message.text.trim()) return;
          onInputChange("");
          onSend(message.text);
          inputRef.current?.focus();
        }}
        className="stella-chat-composer m-3 shrink-0 rounded-2xl border-hairline bg-background/70"
      >
        <PromptInputTextarea
          ref={inputRef}
          value={input}
          onChange={(event) => onInputChange(event.target.value)}
          placeholder="Write to Stella…"
          aria-label="Write to Stella"
          className="min-h-12 text-base text-foreground placeholder:text-muted-foreground"
        />
        <PromptInputFooter className="justify-end p-2">
          <PromptInputSubmit
            status={thinking ? "submitted" : "ready"}
            onStop={onInterrupt}
            disabled={!thinking && !input.trim()}
            className="size-9 rounded-xl bg-orb text-background hover:bg-orb/90"
            aria-label={thinking ? "Stop Stella's reply" : "Send written message"}
          />
        </PromptInputFooter>
      </PromptInput>
    </section>
  );
}
