import type { GuideSection } from "@/app/[locale]/developers/migrate-to-solana/components/migration-guide-blocks";

const MIGRATE = "/developers/migrate-to-solana";

export const NEXT_GUIDE_URL = `${MIGRATE}/starknet/privacy`;

export const RESOURCE_CARD_URLS = [
  "/developers/docs/quickstart",
  "/developers/docs/core",
  "/developers/docs/programs/anchor",
  "/developers",
] as const;

const CAIRO_COUNTER = `#[starknet::interface]
trait ICounter<TContractState> {
    fn increment(ref self: TContractState);
    fn get(self: @TContractState) -> u128;
}

#[starknet::contract]
mod Counter {
    use starknet::storage::{
        StoragePointerReadAccess, StoragePointerWriteAccess,
    };

    #[storage]
    struct Storage {
        count: u128,
    }

    #[abi(embed_v0)]
    impl CounterImpl of super::ICounter<ContractState> {
        fn increment(ref self: ContractState) {
            self.count.write(self.count.read() + 1);
        }
        fn get(self: @ContractState) -> u128 {
            self.count.read()
        }
    }
}`;

const ANCHOR_COUNTER = `#[program]
pub mod counter {
    use super::*;

    pub fn increment(ctx: Context<Increment>) -> Result<()> {
        let counter = &mut ctx.accounts.counter;
        counter.count = counter.count.checked_add(1).unwrap();
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Increment<'info> {
    #[account(mut)]
    pub counter: Account<'info, Counter>,
}

#[account]
pub struct Counter {
    pub count: u64,
}`;

const CAIRO_MAP = `#[storage]
struct Storage {
    balances: Map<ContractAddress, u256>,
}

// write
self.balances.entry(get_caller_address()).write(amount);
// read
self.balances.entry(address).read()`;

const ANCHOR_PDA = `#[account(
    init,
    payer = signer,
    space = 8 + Balance::INIT_SPACE,
    seeds = [b"balance", signer.key().as_ref()],
    bump
)]
pub balance: Account<'info, Balance>,`;

const CAIRO_DISPATCHER = `let token = IERC20Dispatcher { contract_address: token_address };
token.transfer_from(get_caller_address(), recipient, amount);`;

const ANCHOR_CPI = `let cpi_accounts = TransferChecked {
    from: ctx.accounts.from.to_account_info(),
    mint: ctx.accounts.mint.to_account_info(),
    to: ctx.accounts.to.to_account_info(),
    authority: ctx.accounts.owner.to_account_info(),
};
let cpi_ctx = CpiContext::new(ctx.accounts.token_program.key(), cpi_accounts);
token_interface::transfer_checked(cpi_ctx, amount, ctx.accounts.mint.decimals)?;`;

const CAIRO_CONTRACT_TRANSFER = `// The vault holds the staked tokens at its own address
let token = IERC20Dispatcher { contract_address: self.staking_token.read() };
assert(token.transfer(get_caller_address(), amount), 'Transfer failed');`;

const ANCHOR_PDA_SIGNED_CPI = `// The vault PDA owns the token account, so the program signs with its seeds
let vault = &ctx.accounts.vault;
let staking_mint = vault.staking_mint;
let reward_mint = vault.reward_mint;
let signer_seeds: &[&[&[u8]]] =
    &[&[b"vault", staking_mint.as_ref(), reward_mint.as_ref(), &[vault.bump]]];
let cpi_accounts = TransferChecked {
    from: ctx.accounts.vault_staking_tokens.to_account_info(),
    mint: ctx.accounts.staking_mint.to_account_info(),
    to: ctx.accounts.user_staking_tokens.to_account_info(),
    authority: vault.to_account_info(),
};
let cpi_ctx = CpiContext::new_with_signer(
    ctx.accounts.token_program.key(),
    cpi_accounts,
    signer_seeds,
);
token_interface::transfer_checked(cpi_ctx, amount, ctx.accounts.staking_mint.decimals)?;`;

const ANCHOR_COMPUTED_VIEW = `// Anchor returns the value as the transaction's return data
pub fn earned(ctx: Context<Earned>) -> Result<u64> {
    let rpt = math::reward_per_token(&ctx.accounts.vault, Clock::get()?.unix_timestamp)?;
    math::earned(&ctx.accounts.position, rpt)
}`;

const KIT_SIMULATE_VIEW = `// Simulate the instruction and decode the value it returns
const message = pipe(
  createTransactionMessage({ version: 0 }),
  (m) => setTransactionMessageFeePayerSigner(feePayer, m),
  (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
  (m) => appendTransactionMessageInstructions([earnedInstruction], m),
);
const transaction = await signTransactionMessageWithSigners(message);
const { value } = await rpc
  .simulateTransaction(getBase64EncodedWireTransaction(transaction), {
    encoding: "base64",
  })
  .send();
const [data] = value.returnData!.data;
const earned = getU64Decoder().decode(getBase64Encoder().encode(data));`;

const ANCHOR_RENT_PAYER = `#[derive(Accounts)]
pub struct Stake<'info> {
    // Pays rent for the accounts this instruction creates. A sponsor can sign here.
    #[account(mut)]
    pub payer: Signer<'info>,

    // Owns the tokens being staked
    pub user: Signer<'info>,

    #[account(
        init_if_needed,
        payer = payer,
        space = 8 + Position::INIT_SPACE,
        seeds = [b"position", vault.key().as_ref(), user.key().as_ref()],
        bump
    )]
    pub position: Account<'info, Position>,

    // The vault, token accounts, and programs follow
}`;

const CAIRO_REWARD_MATH = `const PRECISION: u256 = 1_000_000_000_000_000_000; // 1e18

fn reward_per_token(self: @ContractState) -> u256 {
    let total = self.total_staked.read();
    let stored = self.reward_per_token_stored.read();
    if total == 0 {
        return stored;
    }
    let state = self.reward_state.read();
    let elapsed: u256 = (get_block_timestamp() - state.last_update).into();
    stored + elapsed * state.rate.into() * PRECISION / total
}`;

const RUST_REWARD_MATH = `pub const PRECISION: u128 = 1_000_000_000_000; // 1e12

pub fn reward_per_token(vault: &Vault, now: i64) -> Result<u128> {
    if vault.total_staked == 0 {
        return Ok(vault.reward_per_token_stored);
    }
    // u64 amounts, u128 intermediates, checked at every step
    let elapsed = now.saturating_sub(vault.last_update).max(0) as u128;
    let added = elapsed
        .checked_mul(vault.reward_rate as u128)
        .and_then(|x| x.checked_mul(PRECISION))
        .and_then(|x| x.checked_div(vault.total_staked as u128))
        .ok_or(StakingError::MathOverflow)?;
    vault
        .reward_per_token_stored
        .checked_add(added)
        .ok_or_else(|| StakingError::MathOverflow.into())
}`;

const LITESVM_EVENTS = `// Replaces spy_events: decode Anchor events from "Program data:" log lines
fn events<E: AnchorDeserialize + Discriminator>(meta: &TransactionMetadata) -> Vec<E> {
    meta.logs
        .iter()
        .filter_map(|line| line.strip_prefix("Program data: "))
        .filter_map(|b64| base64::engine::general_purpose::STANDARD.decode(b64).ok())
        .filter(|bytes| bytes.starts_with(E::DISCRIMINATOR))
        .map(|bytes| E::deserialize(&mut &bytes[E::DISCRIMINATOR.len()..]).unwrap())
        .collect()
}

// In a test
let staked: Vec<Staked> = events(&meta);
assert_eq!(staked[0].amount, 100);`;

const STARKNET_DEPLOY = `scarb build

# Declare the class, then deploy an instance of it
sncast --account my_account declare \\
  --network sepolia \\
  --contract-name Counter
sncast --account my_account deploy \\
  --network sepolia \\
  --class-hash <CLASS_HASH>`;

const SOLANA_DEPLOY = `anchor build

# Deploy the program once
anchor program deploy --provider.cluster devnet`;

const KIT_SPONSORED = `// The fee payer signs and pays for every transaction this client sends
const client = await createClient()
  .use(payer(feePayer))
  .use(solanaRpc({ rpcUrl, rpcSubscriptionsUrl }))
  .use(tokenProgram());

// Two instructions in one atomic transaction: create a mint, then mint to the sender
const createMintIx = await client.token.instructions.createMint({
  newMint: mint,
  decimals: 2,
  mintAuthority: sender.address,
});
const mintToSenderIx = await client.token.instructions.mintToATA({
  mint: mint.address,
  owner: sender.address,
  mintAuthority: sender,
  amount: 100n,
  decimals: 2,
});

await client.sendTransaction([createMintIx, mintToSenderIx]);`;

const CAIRO_VOTING = `#[starknet::interface]
pub trait IVoting<TContractState> {
    fn add_candidate(ref self: TContractState, name: felt252);
    fn vote(ref self: TContractState, name: felt252);
    fn votes(self: @TContractState, name: felt252) -> u64;
}

#[starknet::contract]
mod Voting {
    use starknet::storage::{
        Map, StoragePathEntry, StoragePointerReadAccess,
        StoragePointerWriteAccess,
    };
    use starknet::{ContractAddress, get_caller_address};

    #[storage]
    struct Storage {
        owner: ContractAddress,
        is_candidate: Map<felt252, bool>,
        votes: Map<felt252, u64>,
    }

    #[constructor]
    fn constructor(ref self: ContractState, owner: ContractAddress) {
        self.owner.write(owner);
    }

    #[abi(embed_v0)]
    impl VotingImpl of super::IVoting<ContractState> {
        fn add_candidate(ref self: ContractState, name: felt252) {
            assert(get_caller_address() == self.owner.read(), 'Only owner');
            self.is_candidate.entry(name).write(true);
        }

        fn vote(ref self: ContractState, name: felt252) {
            assert(self.is_candidate.entry(name).read(), 'Unknown candidate');
            let count = self.votes.entry(name).read();
            self.votes.entry(name).write(count + 1);
        }

        fn votes(self: @ContractState, name: felt252) -> u64 {
            self.votes.entry(name).read()
        }
    }
}`;

const VOTING_INSTRUCTIONS = `#[program]
pub mod voting {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        ctx.accounts.config.owner = ctx.accounts.owner.key();
        Ok(())
    }

    pub fn add_candidate(_ctx: Context<AddCandidate>, _name: String) -> Result<()> {
        Ok(())
    }

    pub fn vote(ctx: Context<Vote>, _name: String) -> Result<()> {
        let candidate = &mut ctx.accounts.candidate;
        candidate.votes = candidate.votes.checked_add(1).unwrap();
        Ok(())
    }
}`;

const VOTING_STATE = `#[account]
#[derive(InitSpace)]
pub struct Config {
    pub owner: Pubkey,
}

#[account]
#[derive(InitSpace)]
pub struct Candidate {
    pub votes: u64,
}`;

const VOTING_INITIALIZE = `#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(
        init,
        payer = owner,
        space = 8 + Config::INIT_SPACE,
        seeds = [b"config"],
        bump
    )]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}`;

const VOTING_ADD_CANDIDATE = `#[derive(Accounts)]
#[instruction(name: String)]
pub struct AddCandidate<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(seeds = [b"config"], bump, has_one = owner)]
    pub config: Account<'info, Config>,

    #[account(
        init,
        payer = owner,
        space = 8 + Candidate::INIT_SPACE,
        seeds = [b"candidate", name.as_bytes()],
        bump
    )]
    pub candidate: Account<'info, Candidate>,
    pub system_program: Program<'info, System>,
}`;

const VOTING_VOTE = `#[derive(Accounts)]
#[instruction(name: String)]
pub struct Vote<'info> {
    #[account(mut, seeds = [b"candidate", name.as_bytes()], bump)]
    pub candidate: Account<'info, Candidate>,
}`;

const VOTING_TEST = `anchor build
anchor test`;

const SNFORGE_TEST = `use snforge_std::{
    ContractClassTrait, DeclareResultTrait, declare, start_cheat_caller_address,
    stop_cheat_caller_address,
};
use starknet::ContractAddress;
use voting::{IVotingDispatcher, IVotingDispatcherTrait};

#[test]
fn owner_adds_a_candidate_and_anyone_votes() {
    let owner: ContractAddress = 'owner'.try_into().unwrap();
    let contract = declare("Voting").unwrap().contract_class();
    let (address, _) = contract.deploy(@array![owner.into()]).unwrap();
    let voting = IVotingDispatcher { contract_address: address };

    // Pretend the next calls come from the owner
    start_cheat_caller_address(address, owner);
    voting.add_candidate('alice');
    stop_cheat_caller_address(address);

    voting.vote('alice');
    assert(voting.votes('alice') == 1, 'wrong count');
}`;

const LITESVM_TEST = `use {
    anchor_lang::{
        prelude::*, solana_program::instruction::Instruction, system_program,
        InstructionData, ToAccountMetas,
    },
    litesvm::LiteSVM,
    solana_keypair::Keypair,
    solana_message::{Message, VersionedMessage},
    solana_signer::Signer,
    solana_transaction::versioned::VersionedTransaction,
};

// Build one instruction, sign it, and send it
fn send(svm: &mut LiteSVM, signer: &Keypair, data: Vec<u8>, accounts: Vec<AccountMeta>) {
    let ix = Instruction::new_with_bytes(voting::id(), &data, accounts);
    let msg = Message::new_with_blockhash(&[ix], Some(&signer.pubkey()), &svm.latest_blockhash());
    let tx = VersionedTransaction::try_new(VersionedMessage::Legacy(msg), &[signer]).unwrap();
    svm.send_transaction(tx).unwrap();
}

#[test]
fn owner_adds_a_candidate_and_anyone_votes() {
    let owner = Keypair::new();
    let voter = Keypair::new();
    let name = "alice".to_string();
    let config = Pubkey::find_program_address(&[b"config"], &voting::id()).0;
    let candidate =
        Pubkey::find_program_address(&[b"candidate", name.as_bytes()], &voting::id()).0;

    let mut svm = LiteSVM::new();
    svm.add_program_from_file(voting::id(), "../../target/deploy/voting.so").unwrap();
    svm.airdrop(&owner.pubkey(), 1_000_000_000).unwrap();
    svm.airdrop(&voter.pubkey(), 1_000_000_000).unwrap();

    // Any keypair can sign in a test, so no caller cheatcode is needed
    send(
        &mut svm,
        &owner,
        voting::instruction::Initialize {}.data(),
        voting::accounts::Initialize {
            owner: owner.pubkey(),
            config,
            system_program: system_program::ID,
        }
        .to_account_metas(None),
    );
    send(
        &mut svm,
        &owner,
        voting::instruction::AddCandidate { _name: name.clone() }.data(),
        voting::accounts::AddCandidate {
            owner: owner.pubkey(),
            config,
            candidate,
            system_program: system_program::ID,
        }
        .to_account_metas(None),
    );
    send(
        &mut svm,
        &voter,
        voting::instruction::Vote { _name: name }.data(),
        voting::accounts::Vote { candidate }.to_account_metas(None),
    );

    // Read the account directly: there is no view function to call
    let account = svm.get_account(&candidate).unwrap();
    let state = voting::Candidate::try_deserialize(&mut account.data.as_slice()).unwrap();
    assert_eq!(state.votes, 1);
}`;

// Copy lives in the i18n catalog under
// `developers-chain-migration-starknet.sections.<id>.<key>`.
export const COMPLETE_GUIDE_SECTIONS: readonly GuideSection[] = [
  {
    id: "at-a-glance",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "table", key: "map" },
    ],
  },
  {
    id: "mental-model",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "accountModel", key: "model" },
      {
        type: "codeCompare",
        key: "counterCode",
        samples: [
          { language: "cairo", code: CAIRO_COUNTER },
          { language: "rust", code: ANCHOR_COUNTER },
        ],
      },
      { type: "callout", key: "classes" },
    ],
  },
  {
    id: "language",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "compare", key: "carryOver" },
      { type: "table", key: "types" },
    ],
  },
  {
    id: "accounts",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "table", key: "map" },
      { type: "prose", key: "sponsored" },
      { type: "code", language: "typescript", code: KIT_SPONSORED },
      { type: "prose", key: "sponsoredRent" },
      { type: "code", language: "rust", code: ANCHOR_RENT_PAYER },
      { type: "prose", key: "relayedIntro" },
      { type: "table", key: "relayed" },
      { type: "callout", key: "keys", tone: "warning" },
    ],
  },
  {
    id: "programs",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "flow", key: "execution" },
      { type: "prose", key: "deploying" },
      {
        type: "codeCompare",
        key: "deployCode",
        samples: [
          { language: "bash", code: STARKNET_DEPLOY },
          { language: "bash", code: SOLANA_DEPLOY },
        ],
      },
      { type: "prose", key: "upgrading" },
      {
        type: "code",
        language: "bash",
        code: "solana program set-upgrade-authority <PROGRAM_ADDRESS> --final",
      },
      { type: "prose", key: "factories" },
    ],
  },
  {
    id: "state",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "compare", key: "differences" },
      { type: "stats", key: "caps" },
      { type: "prose", key: "design" },
    ],
  },
  {
    id: "transactions",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "compare", key: "differences" },
      { type: "stats", key: "fees" },
      { type: "prose", key: "limitsIntro" },
      { type: "stats", key: "caps" },
      { type: "prose", key: "compute" },
    ],
  },
  {
    id: "patterns",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "patterns", key: "map" },
      { type: "prose", key: "pda" },
      {
        type: "codeCompare",
        key: "pdaCode",
        samples: [
          { language: "cairo", code: CAIRO_MAP },
          { language: "rust", code: ANCHOR_PDA },
        ],
      },
      { type: "prose", key: "cpi" },
      {
        type: "codeCompare",
        key: "cpiCode",
        samples: [
          { language: "cairo", code: CAIRO_DISPATCHER },
          { language: "rust", code: ANCHOR_CPI },
        ],
      },
      { type: "prose", key: "pdaSigner" },
      {
        type: "codeCompare",
        key: "pdaSignerCode",
        samples: [
          { language: "cairo", code: CAIRO_CONTRACT_TRANSFER },
          { language: "rust", code: ANCHOR_PDA_SIGNED_CPI },
        ],
      },
      { type: "prose", key: "computedViews" },
      { type: "code", language: "rust", code: ANCHOR_COMPUTED_VIEW },
      { type: "code", language: "typescript", code: KIT_SIMULATE_VIEW },
    ],
  },
  {
    id: "port-a-contract",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "code", language: "cairo", code: CAIRO_VOTING },
      {
        type: "steps",
        key: "steps",
        code: {
          0: { language: "rust", code: VOTING_INSTRUCTIONS },
          1: { language: "rust", code: VOTING_STATE },
          2: { language: "rust", code: VOTING_INITIALIZE },
          3: { language: "rust", code: VOTING_ADD_CANDIDATE },
          4: { language: "rust", code: VOTING_VOTE },
          5: { language: "bash", code: VOTING_TEST },
        },
      },
      { type: "callout", key: "viewFunctions" },
    ],
  },
  {
    id: "testing",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "table", key: "map" },
      { type: "prose", key: "example" },
      {
        type: "codeCompare",
        key: "testCode",
        samples: [
          { language: "cairo", code: SNFORGE_TEST },
          { language: "rust", code: LITESVM_TEST },
        ],
      },
      { type: "prose", key: "events" },
      { type: "code", language: "rust", code: LITESVM_EVENTS },
    ],
  },
  {
    id: "tokens",
    blocks: [
      { type: "prose", key: "intro" },
      {
        type: "cards",
        key: "cards",
        urls: [
          `${MIGRATE}/erc20`,
          `${MIGRATE}/erc721`,
          `${MIGRATE}/erc1155`,
          `${MIGRATE}/erc4626`,
          `${MIGRATE}/erc4337`,
          `${MIGRATE}/eip712`,
        ],
      },
      { type: "prose", key: "tokenAccounts" },
      { type: "callout", key: "decimals", tone: "warning" },
      { type: "prose", key: "math" },
      {
        type: "codeCompare",
        key: "mathCode",
        samples: [
          { language: "cairo", code: CAIRO_REWARD_MATH },
          { language: "rust", code: RUST_REWARD_MATH },
        ],
      },
    ],
  },
  {
    id: "tooling",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "table", key: "tools" },
    ],
  },
  {
    id: "ecosystem",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "table", key: "map" },
      { type: "prose", key: "gaming" },
    ],
  },
  {
    id: "privacy",
    blocks: [
      { type: "prose", key: "intro" },
      {
        type: "cards",
        key: "cards",
        urls: [
          `${MIGRATE}/starknet/privacy`,
          `${MIGRATE}/starknet/cryptography`,
        ],
      },
    ],
  },
  {
    id: "move-token-and-users",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "steps", key: "steps" },
    ],
  },
  {
    id: "security",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "checklist", key: "checks" },
    ],
  },
  // Like the Ethereum guide, network and finality close the guide.
  {
    id: "network",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "compare", key: "differences" },
      { type: "callout", key: "commitment" },
    ],
  },
  {
    id: "next-steps",
    blocks: [
      {
        type: "cards",
        key: "cards",
        urls: [
          `${MIGRATE}/starknet/privacy`,
          `${MIGRATE}/starknet/cryptography`,
          "/developers/docs/quickstart",
        ],
      },
    ],
  },
];
