export const PASTE_CHUNK_BYTES = 16 * 1024

/** Convert CRLF, CR and LF to exactly one terminal Enter byte. */
export function normalizePasteNewlines (text: string): string {
    return text.replace(/\r\n|\r|\n/g, '\r')
}

/**
 * Drop a trailing Enter only when it is the only line break in the paste.
 * This preserves the existing trim-on-paste intent without removing the last
 * command from a multiline paste.
 */
export function trimSingleTrailingNewline (text: string): string {
    return text.indexOf('\r') === text.length - 1 ? text.substring(0, text.length - 1) : text
}

/**
 * Split a UTF-8 buffer without cutting a multi-byte code point between chunks.
 * Keeping each chunk independently decodable also protects input middleware
 * that may inspect a chunk before forwarding it to the transport.
 */
export function chunkPasteData (text: string, maxBytes = PASTE_CHUNK_BYTES): Buffer[] {
    if (!Number.isInteger(maxBytes) || maxBytes < 4) {
        throw new Error('Paste chunk size must be an integer of at least 4 bytes')
    }

    const data = Buffer.from(text, 'utf-8')
    const chunks: Buffer[] = []
    let offset = 0

    while (offset < data.length) {
        let end = Math.min(offset + maxBytes, data.length)
        if (end < data.length) {
            while (end > offset && (data[end] & 0xc0) === 0x80) {
                end--
            }
        }
        chunks.push(data.subarray(offset, end))
        offset = end
    }

    return chunks
}
