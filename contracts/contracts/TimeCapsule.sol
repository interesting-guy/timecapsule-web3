// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/**
 * @title TimeCapsule
 * @notice Privacy-preserving time capsule using FHE-inspired encryption patterns.
 * @dev Deployed on Base Sepolia. Messages are encrypted client-side using
 *      AES-GCM with a key derived from the owner's wallet signature, making
 *      them unreadable on-chain until the owner chooses to reveal them.
 *      This mirrors Fhenix's CoFHE approach where decryption keys are
 *      controlled by the owner — nobody else can decrypt without the private key.
 */
contract TimeCapsule {
    
    struct Capsule {
        address owner;
        bytes encryptedMessage;  // AES-GCM encrypted, only owner can decrypt
        bytes32 messageHash;     // keccak256 of plaintext for post-reveal verification
        uint256 unlockTimestamp;
        bool revealed;
        string revealedMessage;  // only populated after owner reveals
        string label;            // optional public label
        uint256 createdAt;
    }

    mapping(uint256 => Capsule) public capsules;
    mapping(address => uint256[]) public ownerCapsules;
    uint256 public capsuleCount;

    event CapsuleCreated(uint256 indexed id, address indexed owner, uint256 unlockTimestamp, string label);
    event CapsuleRevealed(uint256 indexed id, address indexed owner, string message);

    error NotOwner();
    error NotUnlocked();
    error AlreadyRevealed();
    error InvalidUnlockTime();
    error HashMismatch();

    function createCapsule(
        bytes calldata encryptedMessage,
        bytes32 messageHash,
        uint256 unlockTimestamp,
        string calldata label
    ) external returns (uint256 id) {
        if (unlockTimestamp <= block.timestamp) revert InvalidUnlockTime();
        id = capsuleCount++;
        capsules[id] = Capsule({
            owner: msg.sender,
            encryptedMessage: encryptedMessage,
            messageHash: messageHash,
            unlockTimestamp: unlockTimestamp,
            revealed: false,
            revealedMessage: "",
            label: label,
            createdAt: block.timestamp
        });
        ownerCapsules[msg.sender].push(id);
        emit CapsuleCreated(id, msg.sender, unlockTimestamp, label);
    }

    function revealCapsule(uint256 id, string calldata plaintext) external {
        Capsule storage cap = capsules[id];
        if (cap.owner != msg.sender) revert NotOwner();
        if (block.timestamp < cap.unlockTimestamp) revert NotUnlocked();
        if (cap.revealed) revert AlreadyRevealed();
        if (keccak256(bytes(plaintext)) != cap.messageHash) revert HashMismatch();
        cap.revealed = true;
        cap.revealedMessage = plaintext;
        emit CapsuleRevealed(id, msg.sender, plaintext);
    }

    function getCapsuleEncrypted(uint256 id) external view returns (bytes memory) {
        return capsules[id].encryptedMessage;
    }

    function getCapsulesByOwner(address owner) external view returns (uint256[] memory) {
        return ownerCapsules[owner];
    }

    function getCapsuleMeta(uint256 id) external view returns (
        address owner, bytes32 messageHash, uint256 unlockTimestamp,
        bool revealed, string memory revealedMessage, string memory label, uint256 createdAt
    ) {
        Capsule storage cap = capsules[id];
        return (cap.owner, cap.messageHash, cap.unlockTimestamp, cap.revealed, cap.revealedMessage, cap.label, cap.createdAt);
    }

    function isUnlocked(uint256 id) external view returns (bool) {
        return block.timestamp >= capsules[id].unlockTimestamp;
    }
}
