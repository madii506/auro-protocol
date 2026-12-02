// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AuroBrokerRegistry} from "./AuroBrokerRegistry.sol";

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @title  Auro fee router, for Elysium
/// @notice Splits a registered broker's fees in one call: the broker's payout, the trader's referrer, and the protocol,
///         whose share goes to a buyback contract that buys $AURO and burns it. Anyone may route fees for a broker; the
///         split always follows the broker's own entry in the registry, and every split is an event anyone can read.
/// @dev    Status: written, not audited, not deployed. Builder fees are paid on HyperCore today; routing them here
///         automatically needs Elysium's HyperCore hooks (EL1Read / EL1Write), which are not live yet.
contract AuroFeeRouter {
    IERC20 public immutable usdc;
    AuroBrokerRegistry public immutable registry;
    address public immutable buyback;

    uint256 public totalRouted;
    uint256 public totalToProtocol;
    mapping(address => uint256) public routedFor;

    event Routed(address indexed broker, address indexed referrer, uint256 amount, uint256 toBroker, uint256 toReferrer, uint256 toProtocol);

    error Inactive();
    error TransferFailed();

    constructor(IERC20 usdc_, AuroBrokerRegistry registry_, address buyback_) {
        usdc = usdc_;
        registry = registry_;
        buyback = buyback_;
    }

    function route(address broker, address referrer, uint256 amount) external {
        AuroBrokerRegistry.Broker memory b = registry.get(broker);
        if (!b.active) revert Inactive();
        _pull(msg.sender, amount);
        uint256 toProtocol = amount * b.protocolShare / registry.BPS();
        uint256 toReferrer = referrer == address(0) || referrer == broker ? 0 : amount * b.referrerShare / registry.BPS();
        uint256 toBroker = amount - toProtocol - toReferrer;
        totalRouted += amount;
        totalToProtocol += toProtocol;
        routedFor[broker] += amount;
        _send(b.payout, toBroker);
        if (toReferrer != 0) _send(referrer, toReferrer);
        _send(buyback, toProtocol);
        emit Routed(broker, referrer, amount, toBroker, toReferrer, toProtocol);
    }

    function _pull(address from, uint256 amount) private {
        if (!usdc.transferFrom(from, address(this), amount)) revert TransferFailed();
    }

    function _send(address to, uint256 amount) private {
        if (amount != 0 && !usdc.transfer(to, amount)) revert TransferFailed();
    }
}
