// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/access/IAccessControl.sol";
import "@openzeppelin/contracts/access/Ownable2Step.sol";
import "@openzeppelin/contracts/access/extensions/AccessControlEnumerable.sol";
import "./IParticipantRegistry.sol";

contract ParticipantRegistry is AccessControlEnumerable, Ownable2Step, IParticipantRegistry {
    constructor(address initialOwner) Ownable(initialOwner) {
        _grantRole(DEFAULT_ADMIN_ROLE, initialOwner);
    }

    function hasRole(bytes32 role, address account)
        public
        view
        override(AccessControl, IAccessControl, IParticipantRegistry)
        returns (bool)
    {
        return super.hasRole(role, account);
    }

    function owner() public view override(Ownable, IParticipantRegistry) returns (address) {
        return super.owner();
    }

    function grantRole(bytes32 role, address account) public override(AccessControl, IAccessControl) {
        if (role == DEFAULT_ADMIN_ROLE) _checkOwner();
        super.grantRole(role, account);
    }

    function revokeRole(bytes32 role, address account) public override(AccessControl, IAccessControl) {
        if (role == DEFAULT_ADMIN_ROLE) _checkOwner();
        super.revokeRole(role, account);
    }

    function acceptOwnership() public override {
        super.acceptOwnership();
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function renounceOwnership() public view override onlyOwner {
        revert("ParticipantRegistry: ownership can only be transferred");
    }

    function _revokeRole(bytes32 role, address account) internal override returns (bool) {
        require(
            role != DEFAULT_ADMIN_ROLE || account != owner(),
            "ParticipantRegistry: the owner cannot be removed as admin"
        );
        return super._revokeRole(role, account);
    }

    bytes32 public constant FARMER_ROLE = keccak256("FARMER_ROLE");
    bytes32 public constant TRANSPORTER_ROLE = keccak256("TRANSPORTER_ROLE");
    bytes32 public constant MILL_ROLE = keccak256("MILL_ROLE");
    bytes32 public constant STORAGE_ROLE = keccak256("STORAGE_ROLE");
    bytes32 public constant EXPORTER_ROLE = keccak256("EXPORTER_ROLE");
    bytes32 public constant IMPORTER_ROLE = keccak256("IMPORTER_ROLE");
    bytes32 public constant RETAILER_ROLE = keccak256("RETAILER_ROLE");

    function registerParticipant(address wallet, bytes32 role) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(role != DEFAULT_ADMIN_ROLE, "ParticipantRegistry: cannot assign admin role via registration");
        _grantRole(role, wallet);
    }

    function revokeParticipant(address wallet, bytes32 role) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(role != DEFAULT_ADMIN_ROLE, "ParticipantRegistry: cannot revoke admin role via this function");
        _revokeRole(role, wallet);
    }
}
