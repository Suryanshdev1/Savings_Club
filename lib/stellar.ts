import {
  isConnected,
  requestAccess,
  signTransaction,
  setAllowedNetwork,
} from "@stellar/freighter-api";
import {
  SorobanRpc,
  TransactionBuilder,
  Networks,
  Keypair,
  Transaction,
  FeeBumpTransaction,
} from "@stellar/stellar-sdk";

export const getNetworkConfig = () => ({
  rpcUrl:
    process.env.NEXT_PUBLIC_RPC_URL || "https://soroban-testnet.stellar.org",
  networkPassphrase:
    process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE ||
    "Test SDF Network ; September 2015",
  horizonUrl:
    process.env.NEXT_PUBLIC_HORIZON_URL ||
    "https://horizon-testnet.stellar.org",
});

export const getFreighterPublicKey = async (): Promise<string | null> => {
  try {
    if (await isConnected()) {
      const access = await requestAccess();
      return access.address || access.publicKey || null;
    }
    return null;
  } catch (e) {
    console.error("Error connecting to Freighter:", e);
    return null;
  }
};

export const fundWithFriendbot = async (
  publicKey: string,
): Promise<boolean> => {
  try {
    const res = await fetch(`https://friendbot.stellar.org/?addr=${publicKey}`);
    return res.ok;
  } catch (e) {
    console.error("Friendbot error:", e);
    return false;
  }
};

export const signAndSubmitTransaction = async (
  xdr: string,
): Promise<boolean> => {
  try {
    await setAllowedNetwork("TESTNET");
    const { networkPassphrase, rpcUrl } = getNetworkConfig();

    // Sign tx with Freighter
    const signedTx = await signTransaction(xdr, {
      network: "TESTNET",
      networkPassphrase,
    });

    if (signedTx.error) {
      throw new Error(signedTx.error);
    }

    const server = new SorobanRpc.Server(rpcUrl);
    const tx = TransactionBuilder.fromXDR(
      signedTx as string,
      networkPassphrase,
    );

    // Submit tx
    let transaction;
    if (tx instanceof FeeBumpTransaction) {
      transaction = tx;
    } else {
      transaction = tx as Transaction;
    }

    const response = await server.sendTransaction(transaction);
    if (response.status === "ERROR") {
      throw new Error(`Transaction failed: ${JSON.stringify(response)}`);
    }

    // Wait for the ledger to process the transaction
    let statusResponse = await server.getTransaction(response.hash);
    let attempts = 0;
    while (statusResponse.status === "NOT_FOUND" && attempts < 15) {
      await new Promise((r) => setTimeout(r, 2000));
      statusResponse = await server.getTransaction(response.hash);
      attempts++;
    }

    if (statusResponse.status === "SUCCESS") {
      return true;
    } else {
      throw new Error(
        `Transaction execution failed with status: ${statusResponse.status}`,
      );
    }
  } catch (e) {
    console.error("Submit transaction error:", e);
    throw e;
  }
};
