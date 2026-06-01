import {
  SorobanRpc,
  xdr,
  Address,
  Account,
  nativeToScVal,
  Contract,
  TransactionBuilder,
  BASE_FEE,
  scValToNative,
} from "@stellar/stellar-sdk";
import { getNetworkConfig, signAndSubmitTransaction } from "./stellar";

const getContractId = () => {
  return process.env.NEXT_PUBLIC_CONTRACT_ID || "";
};

// Helper to build a transaction
const buildTx = async (
  publicKey: string,
  method: string,
  args: xdr.ScVal[],
): Promise<string> => {
  const { rpcUrl, networkPassphrase } = getNetworkConfig();
  const server = new SorobanRpc.Server(rpcUrl);

  const accountInfo = await server.getAccount(publicKey);
  const account = new Account(
    publicKey,
    accountInfo.sequenceNumber().toString(),
  );
  const contract = new Contract(getContractId());

  let tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const prepared = await server.prepareTransaction(tx);
  return prepared.toXDR();
};

export const joinClub = async (publicKey: string): Promise<boolean> => {
  const args = [new Address(publicKey).toScVal()];
  const xdrStr = await buildTx(publicKey, "join", args);
  return await signAndSubmitTransaction(xdrStr);
};

export const contribute = async (publicKey: string): Promise<boolean> => {
  const args = [new Address(publicKey).toScVal()];
  const xdrStr = await buildTx(publicKey, "contribute", args);
  return await signAndSubmitTransaction(xdrStr);
};

export const payout = async (publicKey: string): Promise<boolean> => {
  const args: xdr.ScVal[] = [];
  const xdrStr = await buildTx(publicKey, "payout", args);
  return await signAndSubmitTransaction(xdrStr);
};

export interface ClubInfo {
  state: number;
  maxMembers: number;
  contributionAmt: number;
  currentRound: number;
  currentMembersCount: number;
}

export const getClubInfo = async (): Promise<ClubInfo | null> => {
  try {
    const { rpcUrl } = getNetworkConfig();
    const server = new SorobanRpc.Server(rpcUrl);
    const contractId = getContractId();

    if (!contractId) return null;

    const contract = new Contract(contractId);
    // Using a generic unauthenticated simulation for read-only
    const tx = new TransactionBuilder(
      new Account(
        "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
        "0",
      ),
      {
        fee: BASE_FEE,
        networkPassphrase: getNetworkConfig().networkPassphrase,
      },
    )
      .addOperation(contract.call("get_info"))
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);

    // Ensure simulation uses successful result
    if (SorobanRpc.Api.isSimulationSuccess(sim) && sim.result) {
      const rawVal = sim.result.retval;
      const resArray = scValToNative(rawVal) as any[];
      return {
        state: resArray[0],
        maxMembers: resArray[1],
        contributionAmt: Number(BigInt(resArray[2])) / 10000000, // Stroops to XLM
        currentRound: resArray[3],
        currentMembersCount: resArray[4],
      };
    }
    return null;
  } catch (e) {
    console.error("Failed to read club info:", e);
    return null;
  }
};

export const checkHasContributed = async (
  publicKey: string,
): Promise<boolean> => {
  try {
    const { rpcUrl } = getNetworkConfig();
    const server = new SorobanRpc.Server(rpcUrl);
    const contractId = getContractId();

    if (!contractId) return false;

    const contract = new Contract(contractId);
    const tx = new TransactionBuilder(
      new Account(
        "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
        "0",
      ),
      {
        fee: BASE_FEE,
        networkPassphrase: getNetworkConfig().networkPassphrase,
      },
    )
      .addOperation(
        contract.call("has_contributed", new Address(publicKey).toScVal()),
      )
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);

    if (SorobanRpc.Api.isSimulationSuccess(sim) && sim.result) {
      return scValToNative(sim.result.retval) as boolean;
    }
    return false;
  } catch (e) {
    console.error("Failed to read user contribution:", e);
    return false;
  }
};
