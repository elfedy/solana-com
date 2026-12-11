import type { GuideSection } from "@/app/[locale]/developers/migrate-to-solana/components/migration-guide-blocks";

const MIGRATE = "/developers/migrate-to-solana";

export const NEXT_GUIDE_URL = `${MIGRATE}/starknet`;

export const RESOURCE_CARD_URLS = [
  "/developers/docs/core/programs/precompiles",
  "/developers/docs/core/programs/syscall-reference",
  "/developers/docs/frontend/messages-and-auth",
] as const;

const ANCHOR_ED25519_CHECK = `use solana_instructions_sysvar::get_instruction_relative;
use solana_sdk_ids::ed25519_program;

// The instruction's accounts include the Instructions sysvar, checked by address:
// #[account(address = solana_sdk_ids::sysvar::instructions::ID)]
// pub instructions: UncheckedAccount<'info>,

pub const CLAIM_MESSAGE_DOMAIN: &[u8] = b"stake_drop:claim:v1";

// The bytes the claimant signs. They bind the program, the airdrop account,
// the recipient, the amount, and an expiry.
pub fn claim_message(airdrop: &Pubkey, recipient: &Pubkey, amount: u64, deadline: i64) -> Vec<u8> {
    [
        CLAIM_MESSAGE_DOMAIN,
        crate::ID.as_ref(),
        airdrop.as_ref(),
        recipient.as_ref(),
        &amount.to_le_bytes(),
        &deadline.to_le_bytes(),
    ]
    .concat()
}

// Replaces assert_valid_signature(claimant, hash, signature).
// The runtime already verified the Ed25519 instruction placed right before
// this one. Here the program checks what it verified.
pub fn require_ed25519_signature(
    instructions_sysvar: &AccountInfo,
    expected_signer: &Pubkey,
    expected_message: &[u8],
) -> Result<()> {
    let ix = get_instruction_relative(-1, instructions_sysvar)
        .map_err(|_| AirdropError::MissingSignatureInstruction)?;
    require_keys_eq!(ix.program_id, ed25519_program::ID, AirdropError::MissingSignatureInstruction);

    let data = &ix.data;
    // [num_signatures: u8, padding: u8, offsets: 7 x u16]
    require!(data.len() >= 16, AirdropError::MalformedSignatureInstruction);
    require!(data[0] == 1, AirdropError::MalformedSignatureInstruction);
    let read_u16 = |at: usize| u16::from_le_bytes([data[at], data[at + 1]]);
    let signature_offset = read_u16(2) as usize;
    let signature_ix = read_u16(4);
    let pubkey_offset = read_u16(6) as usize;
    let pubkey_ix = read_u16(8);
    let message_offset = read_u16(10) as usize;
    let message_size = read_u16(12) as usize;
    let message_ix = read_u16(14);

    // Every offset must point into the Ed25519 instruction itself. Otherwise a
    // caller could make it verify bytes taken from another instruction.
    require!(
        signature_ix == u16::MAX && pubkey_ix == u16::MAX && message_ix == u16::MAX,
        AirdropError::MalformedSignatureInstruction
    );
    data.get(signature_offset..signature_offset + 64)
        .ok_or(AirdropError::MalformedSignatureInstruction)?;
    let pubkey = data
        .get(pubkey_offset..pubkey_offset + 32)
        .ok_or(AirdropError::MalformedSignatureInstruction)?;
    let message = data
        .get(message_offset..message_offset + message_size)
        .ok_or(AirdropError::MalformedSignatureInstruction)?;

    require!(pubkey == expected_signer.as_ref(), AirdropError::WrongSigner);
    require!(message == expected_message, AirdropError::WrongMessage);
    Ok(())
}`;

const KIT_ED25519_INSTRUCTION = `const ED25519_PROGRAM = address("Ed25519SigVerify111111111111111111111111111");

// [count = 1, padding] [7 x u16 offsets] [public key] [signature] [message]
function ed25519Instruction(
  publicKey: Uint8Array,
  signature: Uint8Array,
  message: Uint8Array,
): Instruction {
  const HEADER = 16;
  const THIS_INSTRUCTION = 0xffff;
  const data = new Uint8Array(HEADER + 32 + 64 + message.length);
  const view = new DataView(data.buffer);
  data[0] = 1;
  [
    HEADER + 32, // signature offset
    THIS_INSTRUCTION,
    HEADER, // public key offset
    THIS_INSTRUCTION,
    HEADER + 96, // message offset
    message.length,
    THIS_INSTRUCTION,
  ].forEach((value, i) => view.setUint16(2 + i * 2, value, true));
  data.set(publicKey, HEADER);
  data.set(signature, HEADER + 32);
  data.set(message, HEADER + 96);
  return { programAddress: ED25519_PROGRAM, accounts: [], data };
}

// The claimant signs the same bytes as claim_message, once and offline
const signature = new Uint8Array(await signBytes(claimant.keyPair.privateKey, message));

// Later, a relayer submits both instructions and pays the fee
const claimantKey = new Uint8Array(getAddressEncoder().encode(claimant.address));
await client.sendTransaction([
  ed25519Instruction(claimantKey, signature, message),
  claimWithSignatureInstruction,
]);`;

// Copy lives in the i18n catalog under
// `developers-chain-migration-starknet-cryptography.sections.<id>.<key>`.
export const CRYPTOGRAPHY_SECTIONS: readonly GuideSection[] = [
  {
    id: "at-a-glance",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "table", key: "map" },
    ],
  },
  {
    id: "signing-model",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "compare", key: "compare" },
      { type: "callout", key: "wallets" },
    ],
  },
  {
    id: "verify-in-program",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "flow", key: "flow" },
      { type: "table", key: "precompiles" },
      { type: "callout", key: "checks", tone: "warning" },
      { type: "prose", key: "program" },
      { type: "code", language: "rust", code: ANCHOR_ED25519_CHECK },
      { type: "prose", key: "client" },
      { type: "code", language: "typescript", code: KIT_ED25519_INSTRUCTION },
      { type: "callout", key: "testing" },
    ],
  },
  {
    id: "messages",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "compare", key: "compare" },
    ],
  },
  {
    id: "starknet-signatures",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "callout", key: "attest" },
    ],
  },
  {
    id: "hashes",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "table", key: "map" },
      { type: "callout", key: "recompute", tone: "warning" },
    ],
  },
  {
    id: "curves",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "table", key: "map" },
    ],
  },
  {
    id: "checklist",
    blocks: [
      { type: "prose", key: "intro" },
      { type: "checklist", key: "checks" },
    ],
  },
  {
    id: "next-steps",
    blocks: [
      {
        type: "cards",
        key: "cards",
        urls: [
          `${MIGRATE}/starknet`,
          `${MIGRATE}/starknet/privacy`,
          `${MIGRATE}/eip712`,
        ],
      },
    ],
  },
];
