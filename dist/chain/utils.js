// src/chain/utils.ts
import { keccak256, toUtf8Bytes } from "ethers";
/**
 * Convert arbitrary ID (e.g. a Prisma UUID) into a 32-byte hex string (0x-prefixed).
 * If the input already looks like a 0x-prefixed 32-byte hex, it is returned as-is.
 */
export function idToBytes32(id) {
    if (!id)
        throw new Error("id is required");
    const hexLike = /^0x[0-9a-fA-F]{64}$/;
    if (hexLike.test(id))
        return id;
    return keccak256(toUtf8Bytes(id));
}
