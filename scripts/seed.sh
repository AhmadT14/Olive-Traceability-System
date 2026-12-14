set -e

RPC=${RPC_URL:-http://anvil:8545}
ADMIN_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

# Anvil dev accounts 1-7, one per role. Account 0 is the registry admin.
# backend/scripts/seed-db.js derives the same wallets from Anvil's mnemonic and
# stores their names in the database; keep the two lists in step.
FARMER_ADDR=0x70997970C51812dc3A010C7d01b50e0d17dc79C8
MILL_ADDR=0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC
TRANSPORTER_ADDR=0x90F79bf6EB2c4f870365E785982E1f101E93b906
STORAGE_ADDR=0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65
EXPORTER_ADDR=0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc
IMPORTER_ADDR=0x976EA74026E726554dB657fA54763abd0C3a0aa9
RETAILER_ADDR=0x14dC79964da2C08b23698B3D3cc7Ca32193d9955

# Batches are created by backend/scripts/seed-demo.js through the API, so that
# each one has its records in the database as well as on chain.

register() {
  role="$(cast keccak "$1_ROLE")"
  has="$(cast call "$REGISTRY_ADDRESS" "hasRole(bytes32,address)(bool)" "$role" "$2" --rpc-url "$RPC")"
  if [ "$has" = "true" ]; then
    echo "$1 already registered."
    return
  fi
  echo "Registering $1..."
  cast send "$REGISTRY_ADDRESS" "registerParticipant(address,bytes32)" \
    "$2" "$role" \
    --private-key "$ADMIN_KEY" --rpc-url "$RPC" > /dev/null
}

register FARMER "$FARMER_ADDR"
register MILL "$MILL_ADDR"
register TRANSPORTER "$TRANSPORTER_ADDR"
register STORAGE "$STORAGE_ADDR"
register EXPORTER "$EXPORTER_ADDR"
register IMPORTER "$IMPORTER_ADDR"
register RETAILER "$RETAILER_ADDR"

ADMIN_ADDR=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
FRESH_NONCE_LIMIT=1000000
target=$(( $(date +%s) / 60 ))
for addr in "$ADMIN_ADDR" "$FARMER_ADDR" "$MILL_ADDR" "$TRANSPORTER_ADDR" \
  "$STORAGE_ADDR" "$EXPORTER_ADDR" "$IMPORTER_ADDR" "$RETAILER_ADDR"; do
  nonce="$(cast nonce "$addr" --rpc-url "$RPC")"
  if [ "$nonce" -lt "$FRESH_NONCE_LIMIT" ]; then
    cast rpc anvil_setNonce "$addr" "$(printf '0x%x' "$target")" --rpc-url "$RPC" > /dev/null
    echo "Raised the nonce of $addr from $nonce to $target."
  fi
done

echo "Seed done."
