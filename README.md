# Decentralized Rotating Savings

**Deployed Contract:** [CAO2Y2R4FFY4MGCISSCM3OIICGBLNOSGPANMU3VSWULYZJUDW6MO5QSQ](https://stellar.expert/explorer/testnet/contract/CAO2Y2R4FFY4MGCISSCM3OIICGBLNOSGPANMU3VSWULYZJUDW6MO5QSQ) Club (Chit Fund / Tanda)

A fully decentralized, on-chain rotating savings club built on the Stellar network using Soroban Smart Contracts. Members commit to contributing a fixed amount of XLM every round. Once all members have contributed, a payout function allows releasing the entire pooled amount to one member in rotation, ordered by the sequence they joined. It removes trust dependencies and mathematically ensures each valid round correctly escrows and dispenses pooled assets.

## Tech Stack

- **Rust / Soroban SDK** for smart contracts
- **Next.js 14** (App Router) for the interface
- **TypeScript** & **Tailwind CSS** for styling structure
- **Stellar JavaScript SDK** (@stellar/stellar-sdk)
- **Freighter Wallet** browser extension integration

## Prerequisites

- **Rust installed**: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`
- **Wasm target**: `rustup target add wasm32-unknown-unknown`
- **Stellar CLI**: `cargo install --locked stellar-cli --features opt`
- **Node.js**: v18 or later
- **Freighter Wallet**: [freighter.app](https://freighter.app)

## Project Structure

- `/contracts` - Soroban smart contract logic in Rust
  - `Cargo.toml` - Rust dependencies
  - `src/lib.rs` - The complete ChitFund contract code & unit tests
- `/frontend` - Next.js front-end application
  - `app/` - React pages and layout files
  - `components/` - Wallet connect and main interaction components
  - `lib/` - Stellar network wrappers and UI contract binding code
  - `.env.example` - Template environments
  - `package.json` - Node dependencies

## Step 1 — Build the Smart Contract

```bash
cd contracts
cargo build --target wasm32-unknown-unknown --release
```

This will compile the Soroban contract. The resulting binary will be located at `target/wasm32-unknown-unknown/release/chit_fund.wasm` which is a WebAssembly payload representing your contract logic.

## Step 2 — Set Up a Testnet Identity

Create a fresh deployment account on Stellar Testnet and automatically fund it via Friendbot:

```bash
stellar keys generate --global my-key --network testnet
stellar keys address my-key
```

## Step 3 — Deploy Contract to Testnet

First deploy the WASM file:

```bash
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/chit_fund.wasm \
  --source my-key \
  --network testnet
```

Copy the returned **Contract ID**.

Next, initialize your contract immediately. Replace `<CONTRACT_ID>`, `<YOUR_PUB_KEY>` and `<TOKEN_ID_TESTNET_XLM>` (which is `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` for Testnet XLM) with your values:

```bash
stellar contract invoke \
  --id <CONTRACT_ID> \
  --source my-key \
  --network testnet \
  -- \
  initialize \
  --admin <YOUR_PUB_KEY> \
  --token CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC \
  --max_members 3 \
  --contribution_amt 100000000
```

_(Note: 100000000 stroops = 10 XLM)_

## Step 4 — Install Frontend Dependencies

```bash
frontend
npm install
```

## Step 5 — Configure Environment Variables

Copy the template configuration to your local config file:

```bash
cp ../.env.example .env.local
```

Open `.env.local` and paste the Contract ID from Step 3 into `NEXT_PUBLIC_CONTRACT_ID`.

## Step 6 — Run the Frontend

Start the Next.js dev server:

```bash
npm run dev
```

Open **http://localhost:3000** in your browser to interact with the frontend.

## Step 7 — Using the App

- Install Freighter at https://freighter.app and set it to Testnet mode (Settings → Network → Testnet).
- Click **"Connect Wallet"** to link your Freighter wallet.
- Click **"Get Testnet XLM"** to easily drop 10,000 testnet XLM into your wallet for transactions and contributions via Friendbot.
- **Join Club**: Become part of the chit fund while it's in the "Waiting for Members" phase.
- **Contribute**: Deposit your round commitment when the club goes into "In Progress".
- **Trigger Payout**: Once all members have given their contribution for the current round, hitting this dispenses the pool chunk securely and steps to the next round.

## Smart Contract Functions

- `initialize(admin: Address, token: Address, max_members: u32, contribution_amt: i128)`: _Write_ — Sets up the Chit Fund parameters. Must only be called once.
- `join(member: Address)`: _Write_ — Invoked by arbitrary users to securely register into the rotation pool queue.
- `contribute(member: Address)`: _Write_ — Authorized action to transfer tokens from user to the contract's secure lock box.
- `payout()`: _Write_ — Settles round distribution and moves state counter forward correctly. Asserts all active members have individually contributed.
- `get_info()`: _Read_ — Returns a tuple of state parameters `(state, max_members, contribution_amt, current_round, members_count)`.
- `has_contributed(member: Address)`: _Read_ — Simple helper to boolean check an address' deposit status within a round.

## Common Errors & Fixes

- **"Transaction simulation failed"** → Your contract is either uninitialized, improperly deployed, or you mistakenly specified the wrong CONTRACT_ID string in `.env.local`.
- **"Freighter not found"** → The browser extension is missing. Download it, or simply hit browser refresh if just installed.
- **"Account not found"** → You have an unfunded keypair on Stellar. Click "Get Testnet XLM" to kickstart it properly.
- **"wasm32 target not found"** → Rust cannot compile Soroban binaries. Run: `rustup target add wasm32-unknown-unknown`

## Testnet Resources

- Stellar Testnet Explorer: https://stellar.expert/explorer/testnet
- Stellar Lab (manual transactions): https://lab.stellar.org
- Friendbot: https://friendbot.stellar.org/?addr=YOUR_PUBLIC_KEY
