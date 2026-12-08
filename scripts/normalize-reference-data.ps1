# Mechanical display conversion only; URLs remain byte-for-byte unchanged.
$ErrorActionPreference = 'Stop'
$dataRoot = Join-Path $PSScriptRoot '../content/datasets'
function Convert-DisplayText($value) {
    if ($value -is [string]) {
        if ($value.StartsWith('http')) { return $value }
        return [Microsoft.VisualBasic.Strings]::StrConv($value, [Microsoft.VisualBasic.VbStrConv]::SimplifiedChinese, 2052)
    }
    if ($value -is [System.Collections.IDictionary]) {
        $result = [ordered]@{}
        foreach ($key in $value.Keys) {
            if ($key -in @('traditionalName', 'aliases')) {
                # Search aliases and source-native names must preserve their spelling.
                $result[$key] = $value[$key]
            } elseif ($value[$key] -is [array]) {
                $result[$key] = @($value[$key] | ForEach-Object { Convert-DisplayText $_ })
            } else { $result[$key] = Convert-DisplayText $value[$key] }
        }
        return $result
    }
    if ($value -is [System.Collections.IEnumerable]) {
        return ,@($value | ForEach-Object { Convert-DisplayText $_ })
    }
    return $value
}
foreach ($name in @('levels', 'bosses')) {
    $path = Join-Path $dataRoot "$name.json"
    $data = Get-Content -LiteralPath $path -Raw | ConvertFrom-Json -AsHashtable
    if ($name -eq 'bosses') {
        $data = Convert-DisplayText $data
        foreach ($record in @($data.rows) + @($data.officialCrystals) + @($data.officialS4BossPoints) + @($data.officialReduction)) {
            if ($record.difficulty -eq '极限') { $record.difficulty = '终极' }
            if ($record.boss -eq '皮卡啾') { $record.boss = '粉豆' }
        }
        foreach ($official in @($data.officialCrystals) + @($data.officialS4BossPoints)) {
            $found = @($data.rows | Where-Object { $_.boss -eq $official.boss -and $_.difficulty -eq $official.difficulty })
            if ($found.Count -gt 0) { continue }
            $crystal = $data.officialCrystals | Where-Object { $_.boss -eq $official.boss -and $_.difficulty -eq $official.difficulty } | Select-Object -First 1
            $points = $data.officialS4BossPoints | Where-Object { $_.boss -eq $official.boss -and $_.difficulty -eq $official.difficulty } | Select-Object -First 1
            $isPreview = $official.boss -eq '贝萝娜'
            $data.rows += [ordered]@{
                boss=$official.boss; difficulty=$official.difficulty
                historicalHp=$null; currentHpEstimate=$null; hpStatus='official-entry-hp-pending'
                phaseReference=@(); period=$(if ($isPreview) {'已预告：2026-12-31起'} else {'当前重置条件待核实'})
                representativeDrops=@($(if ($isPreview) {'被诅咒的冤魂的残骸（10个换永恒鞋/手套/披风）';'饥饿的血色冤魂（具体难度分配待核实）'} else {'当前难度奖励待核实'}))
                crystalMeso=$crystal.meso; crystalEffectiveFrom=$crystal.effectiveFrom; s4=$points
                sources=@('https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20389','https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20382')
                caveats=@('官方表列有此难度；未取得可核验现版HP和完整掉落，保留空缺。')
            }
            if ($isPreview) {
                $data.rows[-1].sources += 'https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20385'
                $data.rows[-1].availability = 'announced'
                $data.rows[-1].availabilityStatus = '官方预告2026-12-31起开放；核验日尚未开放。'
            }
        }
        $data.scope = '台服 V284；依S4官方任务分由低到高，其余按历史血量参考排列。培罗德单列历史、现行可挑战状态未核实；贝萝娜为12/31预告。现版HP为待核实或近似研究估算，奖励不保证必掉。'
    } else {
        $data.scope = '海外参考：GMS270怪物与StrategyWiki New Age经验表，尚非台服V284官方现行数值；选择怪物填入基础经验与平均金币袋额。'
    }
    $display = Convert-DisplayText $data
    if ($name -eq 'bosses') {
        foreach ($row in $display.rows) {
            if ($row.difficulty -eq '极限') {
                $row.difficulty = '终极'
                $row.aliases = @('极限', 'Extreme')
            }
            if ($row.boss -eq '皮卡啾') {
                $row.boss = '粉豆'
                $row.aliases = @('皮卡啾', 'Pink Bean')
            }
        }
    }
    $display | ConvertTo-Json -Depth 100 | Set-Content -LiteralPath $path -Encoding utf8NoBOM
}
