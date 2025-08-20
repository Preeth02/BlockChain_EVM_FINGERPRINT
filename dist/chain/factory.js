import { EthersAdapter } from "./etherAdapter.js";
import { FileAdapter } from "./fileAdapter.js";
let adapter = null;
export async function getAdapter() {
    if (adapter)
        return adapter;
    const provider = process.env.CHAIN_PROVIDER ?? "file";
    if (provider === "ethers") {
        adapter = new EthersAdapter();
    }
    else {
        adapter = new FileAdapter();
    }
    await adapter.init();
    return adapter;
}
export async function resetAdapter() {
    adapter = null; // Reset the adapter to force re-initialization
}
