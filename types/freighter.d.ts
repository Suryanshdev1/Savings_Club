declare module "@stellar/freighter-api" {
  export function isConnected(): Promise<boolean>;
  export function requestAccess(): Promise<{
    address?: string;
    publicKey?: string;
  }>;
  export function signTransaction(
    xdr: string,
    opts: { network: string; networkPassphrase?: string },
  ): Promise<string | { error: string }>;
  export function setAllowedNetwork(network: string): Promise<void>;
}
