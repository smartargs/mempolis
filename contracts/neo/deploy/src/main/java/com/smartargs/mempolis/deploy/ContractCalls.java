package com.smartargs.mempolis.deploy;

import io.neow3j.contract.SmartContract;
import io.neow3j.protocol.Neow3j;
import io.neow3j.protocol.core.response.NeoApplicationLog;
import io.neow3j.script.ScriptBuilder;
import io.neow3j.transaction.Transaction;
import io.neow3j.types.ContractParameter;
import io.neow3j.types.Hash160;
import io.neow3j.types.Hash256;
import io.neow3j.types.NeoVMStateType;
import io.neow3j.utils.Await;
import io.neow3j.wallet.Account;

import java.io.IOException;
import java.math.BigInteger;
import java.util.List;

/** Calls on one contract: signed calls by one account that wait until they ran, and read-only integer reads. */
public final class ContractCalls {

    private final Neow3j neow3j;
    private final SmartContract contract;
    private final SignedTransactions transactions;

    public ContractCalls(Neow3j neow3j, Hash160 contract, Account signer) {
        this.neow3j = neow3j;
        this.contract = new SmartContract(contract, neow3j);
        this.transactions = new SignedTransactions(neow3j, signer);
    }

    /** Sends {@code method} with {@code params}, waits until it ran, fails if it faulted, and returns its transaction. */
    public Hash256 send(String method, ContractParameter... params) throws IOException {
        byte[] script = new ScriptBuilder().contractCall(contract.getScriptHash(), method, List.of(params)).toArray();
        Transaction transaction = transactions.create(script);
        Hash256 hash = transaction.send().getSendRawTransaction().getHash();
        Await.waitUntilTransactionIsExecuted(hash, neow3j);
        NeoApplicationLog.Execution execution = neow3j.getApplicationLog(hash).send().getApplicationLog().getExecutions().get(0);
        if (execution.getState() != NeoVMStateType.HALT) throw new IllegalStateException(method + " faulted: " + execution.getException());
        return hash;
    }

    /** The integer {@code method} returns for {@code params}, read without a transaction. */
    public BigInteger read(String method, ContractParameter... params) throws IOException {
        return contract.callInvokeFunction(method, List.of(params)).getInvocationResult().getStack().get(0).getInteger();
    }
}
