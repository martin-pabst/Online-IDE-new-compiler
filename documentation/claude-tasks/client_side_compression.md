# Client-side compression of workspace files

State: analysis only (2026-12-17), nothing implemented or measured.

## Problem

The client sends workspaces and their files to the server, which stores them in the database. The server caches the files it saw during the last 8 days and keeps them gzip-compressed in memory. Compressing and decompressing costs compute time on the server.

Idea: compress in the client. Question: JSON can't hold binary data, so binary data has to be base64-encoded and converted on the server. Is there a JSON-like format with binary data, e.g. protobuf?

## Recommendation

1. Fix the double compression in `clone()` (see "Findings in the server code"). No protocol change needed.
2. Profile the server.
3. Only if compression still matters: compress in the client and keep JSON with base64.

## Binary formats

| Format | Character | Cost of switching |
|---|---|---|
| CBOR, MessagePack | "binary JSON" with a native byte array type, no schema | Low to medium. Gson supports neither, so the server needs another library (e.g. Jackson for CBOR). |
| Protobuf | has a `bytes` type, compact and fast | High. `.proto` schemas, generated code in client and server, all DTOs converted. |
| `multipart/form-data` | JSON part plus binary parts | Awkward with many files in nested structures. |

Protobuf would work, but it is a big rewrite just to avoid a cheap conversion. If raw binary is wanted, CBOR is the better choice.

## Why base64 is good enough

Rough orders of magnitude, **not measured** on this server:

- gzip compresses text at about 50-100 MB/s.
- Java's `Base64` decoder handles well over 500 MB/s, on data which is already several times smaller.
- Gzipped and base64-encoded source code is still much smaller than the original, so the JSON parser has less to do as well.

## Findings in the server code

Server project: `Backend-Template`, paths below are relative to `src/main/`.

- `both/tools/CompressedString.java` compresses only texts of 20,000 characters or more. Smaller texts are kept as they are. Such big files are probably rare in student code, so the possible gain may be small.
- **Probably compressed twice per file update:** `copyValuesFromOnlyForFileupdateController` (`javaide/database/model/File.java`) calls `fi.text.clone()` and `fi.text_before_revision.clone()`. `clone()` is `new CompressedString(this.get())`, so for big texts it decompresses, hashes and compresses again. Copying the fields in `clone()` avoids this (the byte array is never changed in place). `getCloneWithoutInsertingIntoDBAndWithIdNull` uses `clone()` too.
- The MD5 is computed for every string, but no caller of `CompressedString.getMd5` / `getMd5WithFileSuffix` was found (searched by text only, check before removing).
- The constructor `CompressedString(byte[])` decompresses immediately to compute MD5 and length. For client-side compression it must not do that.
- The database needs plain text (`file.text` is `longtext`, `text_before_revision` is `mediumtext`, `BaseDAO` writes `get()`). So the server still decompresses on every write, unless the columns become blobs. Decompressing is much cheaper than compressing.
- **To check:** Javalin probably compresses larger HTTP responses by default. Compressed data inside JSON would then be gzipped a second time, which could cost more than the cache does.

## If compression moves to the client

- Send e.g. `text_gz: "H4sIA..."` instead of `text`. The server only base64-decodes it into the `byte[]` of `CompressedString`.
- Browser: `CompressionStream("gzip")`. It is asynchronous, so `sendBeacon` on page unload (`src/client/communication/NetworkManager.ts`) needs the synchronous `pako.gzip` (`pako` is already a dependency).
- Keep accepting plain `text`, for small files and for browsers still running the old client.
- Server to client: the server can send its cached bytes the same way; the client must then understand `text_gz` in responses, and old clients must still get `text`.
- Limit the decompressed size on the server: a tiny gzip upload can expand to gigabytes.
