// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title  Auro broker registry, for Elysium
/// @notice A public list of brokers. On Hyperliquid a broker is a builder address that may charge a fee on the orders it
///         routes. This registry gives each one a name, a fee and a payout split that anyone can read. Registration is
///         permissionless: only a broker's own address can create or change its entry, and nobody can remove it.
/// @dev    Status: written, not audited, not deployed.
contract AuroBrokerRegistry {
    uint16 public constant MAX_FEE = 100;              // tenths of a basis point: 100 = 0.1%, Hyperliquid's cap on perps
    uint16 public constant BPS = 10_000;
    uint16 public constant MIN_PROTOCOL_SHARE = 1_000; // 10% of a registered broker's take goes to the protocol

    struct Broker {
        string name;
        address payout;        // where the broker's share is sent
        uint16 fee;            // tenths of a basis point, charged on order notional
        uint16 referrerShare;  // bps of the broker's take passed to the trader's referrer
        uint16 protocolShare;  // bps of the broker's take sent to the buyback (at least MIN_PROTOCOL_SHARE)
        uint64 since;
        bool active;
    }

    mapping(address => Broker) private _brokers;
    mapping(bytes32 => address) public ownerOfName;
    address[] public all;

    event Registered(address indexed broker, string name, address payout, uint16 fee, uint16 referrerShare, uint16 protocolShare);
    event Updated(address indexed broker, address payout, uint16 fee, uint16 referrerShare, uint16 protocolShare, bool active);

    error FeeTooHigh();
    error BadShares();
    error BadName();
    error NameTaken();
    error AlreadyRegistered();
    error NotRegistered();
    error ZeroPayout();

    function register(string calldata name, address payout, uint16 fee, uint16 referrerShare, uint16 protocolShare) external {
        if (_brokers[msg.sender].since != 0) revert AlreadyRegistered();
        bytes32 key = _key(name);
        if (ownerOfName[key] != address(0)) revert NameTaken();
        _check(payout, fee, referrerShare, protocolShare);
        ownerOfName[key] = msg.sender;
        _brokers[msg.sender] = Broker(name, payout, fee, referrerShare, protocolShare, uint64(block.timestamp), true);
        all.push(msg.sender);
        emit Registered(msg.sender, name, payout, fee, referrerShare, protocolShare);
    }

    function update(address payout, uint16 fee, uint16 referrerShare, uint16 protocolShare, bool active) external {
        Broker storage b = _brokers[msg.sender];
        if (b.since == 0) revert NotRegistered();
        _check(payout, fee, referrerShare, protocolShare);
        (b.payout, b.fee, b.referrerShare, b.protocolShare, b.active) = (payout, fee, referrerShare, protocolShare, active);
        emit Updated(msg.sender, payout, fee, referrerShare, protocolShare, active);
    }

    function get(address broker) external view returns (Broker memory) { return _brokers[broker]; }
    function count() external view returns (uint256) { return all.length; }

    function _check(address payout, uint16 fee, uint16 referrerShare, uint16 protocolShare) private pure {
        if (payout == address(0)) revert ZeroPayout();
        if (fee > MAX_FEE) revert FeeTooHigh();
        if (protocolShare < MIN_PROTOCOL_SHARE || uint256(referrerShare) + protocolShare > BPS) revert BadShares();
    }

    // names: 3 to 24 characters of a-z, 0-9, space, dot or dash; unique without regard to case
    function _key(string calldata name) private pure returns (bytes32) {
        bytes memory s = bytes(name);
        if (s.length < 3 || s.length > 24) revert BadName();
        bytes memory low = new bytes(s.length);
        for (uint256 i; i < s.length; ++i) {
            bytes1 c = s[i];
            if (c >= 0x41 && c <= 0x5A) c = bytes1(uint8(c) + 32);
            bool ok = (c >= 0x61 && c <= 0x7A) || (c >= 0x30 && c <= 0x39) || c == 0x20 || c == 0x2E || c == 0x2D;
            if (!ok) revert BadName();
            low[i] = c;
        }
        return keccak256(low);
    }
}
