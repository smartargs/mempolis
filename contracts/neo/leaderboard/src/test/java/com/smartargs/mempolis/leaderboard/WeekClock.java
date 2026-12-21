package com.smartargs.mempolis.leaderboard;

import com.smartargs.mempolis.testkit.ReadyNeoExpressContainer;
import io.neow3j.contract.SmartContract;

import static com.smartargs.mempolis.testkit.TestHelper.read;
import static org.assertj.core.api.Assertions.assertThat;

final class WeekClock {
    static void advance(ReadyNeoExpressContainer node, SmartContract board, int previous) throws Exception {
        for (int attempt = 0; attempt < 4; attempt++) {
            if (read(board, "currentWeek").getInteger().intValueExact() != previous) break;
            try {
                node.fastForward(604800, 1);
            } catch (Exception e) {
                if (!e.getMessage().contains("Inventory already exists")) throw e;
            }
            for (int poll = 0; poll < 10; poll++) {
                if (read(board, "currentWeek").getInteger().intValueExact() != previous) break;
                Thread.sleep(100);
            }
        }
        assertThat(read(board, "currentWeek").getInteger().intValueExact()).isEqualTo(previous + 1);
    }
}
