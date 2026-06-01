"use client";
import { useState, useEffect } from "react";
import {
  getClubInfo,
  ClubInfo,
  checkHasContributed,
  joinClub,
  contribute,
  payout,
} from "../lib/contract";

export default function MainFeature({
  connectedWallet,
}: {
  connectedWallet: string | null;
}) {
  const [info, setInfo] = useState<ClubInfo | null>(null);
  const [hasContributed, setHasContributed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshData = async () => {
    setLoading(true);
    try {
      const data = await getClubInfo();
      setInfo(data);
      if (connectedWallet) {
        const paid = await checkHasContributed(connectedWallet);
        setHasContributed(paid);
      }
    } catch (e) {
      console.error(e);
      setError(
        "Failed to fetch contract data. Is the Contract ID set correctly?",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectedWallet]);

  const handleAction = async (
    actionFn: (key: string) => Promise<boolean>,
    actionName: string,
  ) => {
    if (!connectedWallet) return;
    setLoadingAction(actionName);
    setError(null);
    try {
      await actionFn(connectedWallet);
      await refreshData();
    } catch (err: any) {
      console.error(err);
      setError(err.message || `Failed to ${actionName}`);
    } finally {
      setLoadingAction(null);
    }
  };

  if (!connectedWallet) {
    return (
      <div className="p-8 text-center text-gray-400 bg-gray-900 rounded-lg">
        Please connect your Freighter wallet to continue.
      </div>
    );
  }

  if (loading && !info && loadingAction === null) {
    return (
      <div className="p-8 text-center text-blue-400 pt-10">
        Loading Club Data...
      </div>
    );
  }

  if (!info) {
    return (
      <div className="p-8 text-center text-red-400 border border-red-900 rounded-lg bg-red-950 bg-opacity-20">
        <p>Contract info not available.</p>
        <p className="text-sm mt-2 text-red-300">
          Ensure the contract is deployed and NEXT_PUBLIC_CONTRACT_ID is set in
          .env.local
        </p>
        <button
          onClick={refreshData}
          className="mt-4 px-4 py-2 bg-red-800 text-white rounded"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
      <div className="p-6 bg-gray-900 border border-gray-800 rounded-xl shadow-lg">
        <h2 className="text-2xl font-semibold text-white mb-4">
          Chit Fund Status
        </h2>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="p-4 bg-gray-800 rounded-lg">
            <div className="text-sm text-gray-400">Status</div>
            <div className="text-lg text-white font-medium">
              {info.state === 0 && "Waiting for Members"}
              {info.state === 1 && "In Progress"}
              {info.state === 2 && "Finished"}
            </div>
          </div>
          <div className="p-4 bg-gray-800 rounded-lg">
            <div className="text-sm text-gray-400">Members</div>
            <div className="text-lg text-white font-medium">
              {info.currentMembersCount} / {info.maxMembers}
            </div>
          </div>
          <div className="p-4 bg-gray-800 rounded-lg">
            <div className="text-sm text-gray-400">Contribution Amount</div>
            <div className="text-lg text-white font-medium">
              {info.contributionAmt} XLM
            </div>
          </div>
          <div className="p-4 bg-gray-800 rounded-lg">
            <div className="text-sm text-gray-400">Current Round</div>
            <div className="text-lg text-white font-medium">
              {info.currentRound}
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 mb-6 text-sm text-red-200 bg-red-900 bg-opacity-40 border border-red-800 rounded">
            {error}
          </div>
        )}

        <div className="space-y-4 pt-4 border-t border-gray-800">
          <h3 className="text-lg font-medium text-white">Actions</h3>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => handleAction(joinClub, "Join Club")}
              disabled={
                info.state !== 0 ||
                info.currentMembersCount >= info.maxMembers ||
                !!loadingAction
              }
              className="flex-1 py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:bg-gray-700 text-white font-medium rounded-lg transition"
            >
              {loadingAction === "Join Club" ? "Processing..." : "Join Club"}
            </button>

            <button
              onClick={() => handleAction(contribute, "Contribute")}
              disabled={info.state !== 1 || hasContributed || !!loadingAction}
              className="flex-1 py-3 px-4 bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:bg-gray-700 text-white font-medium rounded-lg transition"
            >
              {loadingAction === "Contribute"
                ? "Processing..."
                : hasContributed
                  ? "Contributed ✓"
                  : "Contribute"}
            </button>

            <button
              onClick={() => handleAction(payout, "Trigger Payout")}
              disabled={info.state !== 1 || !!loadingAction}
              className="flex-1 py-3 px-4 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:bg-gray-700 text-white font-medium rounded-lg transition"
            >
              {loadingAction === "Trigger Payout"
                ? "Processing..."
                : "Trigger Payout"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
