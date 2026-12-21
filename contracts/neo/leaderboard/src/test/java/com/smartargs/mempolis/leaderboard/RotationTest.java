package com.smartargs.mempolis.leaderboard;

import com.smartargs.mempolis.leaderboard.testsupport.LargeRegistry;
import com.smartargs.mempolis.testkit.ReadyNeoExpressContainer;
import com.smartargs.mempolis.testkit.TestHelper;
import io.neow3j.contract.SmartContract;
import io.neow3j.protocol.Neow3j;
import io.neow3j.test.ContractTest;
import io.neow3j.test.ContractTestExtension;
import io.neow3j.wallet.Account;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.RegisterExtension;

import static com.smartargs.mempolis.testkit.TestHelper.*;
import static io.neow3j.types.ContractParameter.*;
import static org.assertj.core.api.Assertions.assertThat;

@ContractTest(blockTime = 1, contracts = {LargeRegistry.class}, configFile = TestHelper.NODE_CONFIG)
public class RotationTest {
    private static final ReadyNeoExpressContainer node = new ReadyNeoExpressContainer();
    @RegisterExtension
    private static final ContractTestExtension ext = new ContractTestExtension(node);
    private Neow3j rpc;
    private Account owner;
    private SmartContract registry, board;

    private void bench(int first, int last, boolean benched) throws Throwable {
        assertHalted(send(board, "benchTracks", owner, integer(first), integer(last), bool(benched)), rpc);
    }

    private void assertCurrent(int number) throws Exception {
        assertThat(read(board, "currentTrack").getByteArray()).isEqualTo(read(registry, "tokenAt", integer(number)).getByteArray());
    }

    private void openAndAdvance(int number) throws Throwable {
        int week = read(board, "currentWeek").getInteger().intValueExact();
        assertCurrent(number);
        assertHalted(send(board, "openWeek", owner), rpc);
        assertThat(read(board, "weekTrack", integer(week)).getByteArray()).isEqualTo(read(registry, "tokenAt", integer(number)).getByteArray());
        WeekClock.advance(node, board, week);
    }

    @Test
    @DisplayName("The cooldown holds across entire benched blocks and a partial reopening restores mint order")
    void largeCatalogue() throws Throwable {
        rpc = ext.getNeow3j();
        registry = ext.getDeployedContract(LargeRegistry.class);
        owner = fundedAccount(rpc, ext);
        board = deploy(FullGasLeaderboard.class, owner, array(hash160(owner.getScriptHash()), hash160(registry.getScriptHash())), rpc);
        for (int first = 1; first <= 256; first += 64) bench(first, first + 63, true);
        assertCurrent(257);
        bench(257, 320, true);
        assertThat(read(board, "currentTrack").getValue()).isNull();
        bench(255, 258, false);
        assertCurrent(255);
        bench(255, 258, true);
        bench(2, 2, false);
        openAndAdvance(2);
        bench(1, 1, false);
        openAndAdvance(1);
        bench(66, 71, false);
        openAndAdvance(66);
        assertCurrent(67);
    }
}
