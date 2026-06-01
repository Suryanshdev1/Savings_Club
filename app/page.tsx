"use client";
import { useState } from "react";
import WalletConnect from "../components/WalletConnect";
import MainFeature from "../components/MainFeature";

export default function Home() {
  const [wallet, setWallet] = useState<string | null>(null);

  return (
    <main className="flex min-h-screen flex-col items-center p-4 sm:p-8 lg:p-24">
      <div className="z-10 w-full max-w-5xl items-center justify-between font-mono text-sm">
        <WalletConnect
          onConnect={setWallet}
          onDisconnect={() => setWallet(null)}
          connectedWallet={wallet}
        />

        <MainFeature connectedWallet={wallet} />
      </div>
    </main>
  );
}
