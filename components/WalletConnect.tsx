"use client";
import { useState, useEffect } from "react";
import { getFreighterPublicKey, fundWithFriendbot } from "../lib/stellar";

interface Props {
  onConnect: (pubKey: string) => void;
  onDisconnect: () => void;
  connectedWallet: string | null;
}

export default function WalletConnect({
  onConnect,
  onDisconnect,
  connectedWallet,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connectWallet = async () => {
    setLoading(true);
    setError(null);
    try {
      const pubKey = await getFreighterPublicKey();
      if (pubKey) {
        onConnect(pubKey);
      } else {
        setError(
          "Freighter not found or access denied. Please install from https://freighter.app and configure Testnet.",
        );
      }
    } catch (err) {
      setError("Connection failed.");
    } finally {
      setLoading(false);
    }
  };

  const fundWallet = async () => {
    if (!connectedWallet) return;
    setLoading(true);
    setError(null);
    try {
      const success = await fundWithFriendbot(connectedWallet);
      if (success) {
        alert("Funded via Friendbot successfully!");
      } else {
        setError("Failed to fund via Friendbot.");
      }
    } catch (err) {
      setError("Funding failed.");
    } finally {
      setLoading(false);
    }
  };

  const formatKey = (key: string) =>
    `${key.substring(0, 4)}...${key.substring(key.length - 4)}`;

  return (
    <div className="flex flex-col items-center justify-between p-4 bg-gray-900 border-b border-gray-800 w-full mb-8 rounded-lg shadow-md md:flex-row">
      <div className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-500">
        Stellar Chit Fund
      </div>

      <div className="flex gap-4 mt-4 md:mt-0">
        {connectedWallet ? (
          <>
            <button
              onClick={fundWallet}
              disabled={loading}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded hover:bg-indigo-700 disabled:opacity-50"
            >
              Get Testnet XLM
            </button>
            <div className="flex items-center gap-4 px-4 py-2 text-sm font-medium text-blue-200 bg-blue-900 bg-opacity-30 border border-blue-800 rounded">
              {formatKey(connectedWallet)}
              <button
                onClick={onDisconnect}
                className="text-gray-400 hover:text-white"
                title="Disconnect"
              >
                ✕
              </button>
            </div>
          </>
        ) : (
          <button
            onClick={connectWallet}
            disabled={loading}
            className="px-4 py-2 font-semibold text-white bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Connecting..." : "Connect Wallet"}
          </button>
        )}
      </div>
      {error && (
        <div className="absolute top-20 text-red-400 text-sm mt-2">{error}</div>
      )}
    </div>
  );
}
