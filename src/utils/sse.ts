import { createParser } from 'eventsource-parser';

interface ChatStreamCallbacks {
  onContent: (content: string) => void;
  onReasoningContent: (content: string) => void;
}

interface ChatCompletionChunk {
  choices?: Array<{
    delta?: {
      content?: unknown;
      reasoning_content?: unknown;
    };
  }>;
}

export async function consumeChatCompletionStream(
  stream: ReadableStream<Uint8Array>,
  callbacks: ChatStreamCallbacks
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let finished = false;

  const parser = createParser(event => {
    if (event.type !== 'event' || finished) return;

    if (event.data.trim() === '[DONE]') {
      finished = true;
      return;
    }

    try {
      const data = JSON.parse(event.data) as ChatCompletionChunk;
      const delta = data.choices?.[0]?.delta;
      if (!delta) return;

      if (typeof delta.reasoning_content === 'string' && delta.reasoning_content) {
        callbacks.onReasoningContent(delta.reasoning_content);
      }
      if (typeof delta.content === 'string' && delta.content) {
        callbacks.onContent(delta.content);
      }
    } catch (error) {
      console.warn('Skipping malformed SSE event', error);
    }
  });

  try {
    while (!finished) {
      const { done, value } = await reader.read();
      if (done) {
        const remaining = decoder.decode();
        if (remaining) parser.feed(remaining);
        // Some providers close immediately after the final data line.
        parser.feed('\n\n');
        break;
      }

      parser.feed(decoder.decode(value, { stream: true }));
    }

    if (finished) {
      await reader.cancel();
    }
  } finally {
    reader.releaseLock();
  }
}
