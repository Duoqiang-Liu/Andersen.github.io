const topics = {
  "digital-logic": {
    group: "path", label: "PHASE 01 · DIGITAL FOUNDATIONS", title: "数字逻辑基础", time: "约 12 分钟",
    intro: "从布尔代数、组合与时序电路出发，建立 FPGA 必需的硬件思维；进一步理解时序约束、有限状态机与跨时钟域设计，知道逻辑“能算”之外，为什么还必须“按时算完”。",
    goals: ["区分组合逻辑、时序逻辑与寄存器", "看懂建立/保持时间与时序裕量", "设计可综合、可验证的有限状态机", "识别并安全处理跨时钟域信号"],
    sections: [
      { id: "logic-basics", title: "1. 逻辑门、布尔代数与组合逻辑", body: `
        <p>数字电路把连续电压抽象为离散逻辑值。FPGA 的组合逻辑由 LUT 等可编程资源实现，输出只由当前输入决定，不保存历史。与门、或门、非门及其组合可用布尔代数化简；异或常用于奇偶校验、比较和加法器。</p>
        <p>多路选择器是组合逻辑的典型结构：选择信号决定哪一路数据传到输出。译码器则把紧凑编码变成互斥控制信号。加法器、比较器、地址译码和多数算术表达式最终都会被综合成组合网络。</p>
        <div class="flow"><span>输入</span><i>→</i><span>布尔运算 / LUT</span><i>→</i><span>输出</span></div>
        <p>组合路径有传播延迟。逻辑层级越多、扇出越大、布线越长，延迟通常越大。写 RTL 时不必手工实例化每个门，但要避免无意生成过长的串行依赖；必要时用流水寄存器切分路径。</p>
        <div class="code-wrap"><div class="code-label">组合逻辑 · 所有分支都要赋值</div><pre><code>always_comb begin
  y = '0;                 // 默认值，避免推导锁存器
  case (sel)
    2'b00: y = a;
    2'b01: y = b;
    2'b10: y = a ^ b;
    default: y = '0;
  endcase
end</code></pre></div>
        <div class="callout"><b>常见陷阱：</b>组合过程中的某些分支没有给变量赋值，综合器必须保留旧值，通常会推导出锁存器。除非设计确实需要电平敏感锁存器，否则应为每个输出先给默认值，再覆盖具体分支。</div>` },
      { id: "sequential", title: "2. 时序逻辑、寄存器与时钟", body: `
        <p>时序逻辑依赖当前输入和已经保存的状态。边沿触发寄存器在时钟有效边沿采样 D，并在之后更新 Q。同步设计通常让同一时钟域内的状态只在时钟边沿改变，这样工具才能围绕明确的时钟周期分析路径。</p>
        <p>寄存器之间的组合逻辑形成“寄存器到寄存器”路径。以同一时钟域为例，源寄存器发出的数据必须经过组合逻辑，在下一个采样边沿之前到达目的寄存器；寄存器边界因此既是状态保存点，也是时序分析的边界。</p>
        <div class="code-wrap"><div class="code-label">边沿触发寄存器 · SystemVerilog</div><pre><code>always_ff @(posedge clk) begin
  if (!rst_n)
    count &lt;= '0;
  else if (enable)
    count &lt;= count + 1'b1;
end</code></pre></div>
        <p>非阻塞赋值 <code>&lt;=</code> 描述时钟边沿触发的状态更新；阻塞赋值 <code>=</code> 常用于组合过程。多个时序寄存器在同一边沿读取旧值，再一起更新，这正是流水线行为的重要基础。</p>
        <p>复位策略要与芯片、时钟启动和系统要求配合。同步复位在时钟边沿生效；异步复位可不等待时钟立即置位，但异步释放可能违反恢复/移除时间，因此常见做法是异步置位、同步释放，并对各时钟域分别处理。</p>
        <div class="callout good"><b>记住：</b>RTL 是硬件行为的描述。寄存器的数量、时钟边沿、复位方式和赋值语义，都会影响真实电路结构。</div>` },
      { id: "timing", title: "3. 建立/保持时间与时序思维", body: `
        <p>接收寄存器在有效时钟边沿附近有一个采样窗口。数据必须在采样边沿前稳定一段最小时间，称为<strong>建立时间</strong>（setup）；在边沿后继续保持稳定一段时间，称为<strong>保持时间</strong>（hold）。违反任一条件都可能导致错误采样或亚稳态。</p>
        <p>建立检查主要关注最大延迟：源寄存器 clock-to-Q、组合逻辑和布线延迟，加上建立时间，不能超过有效时钟周期及相关时钟偏斜预算。保持检查关注最小延迟：数据不能过早抵达。降低时钟频率可以帮助某些建立问题，但不能修复保持问题。</p>
        <div class="table-wrap"><table><thead><tr><th>报告概念</th><th>含义</th><th>设计者如何理解</th></tr></thead><tbody>
          <tr><td>WNS</td><td>最差路径的时序裕量</td><td>负值表示至少一条受约束路径未满足要求</td></tr>
          <tr><td>TNS</td><td>所有负裕量路径的累积</td><td>反映违例规模，定位时还要查看具体路径</td></tr>
          <tr><td>Slack</td><td>要求到达时间减去实际到达时间</td><td>正裕量通常表示通过该项检查</td></tr>
          <tr><td>时钟不确定度</td><td>抖动、偏差等安全预算</td><td>过于乐观的约束会掩盖风险</td></tr>
        </tbody></table></div>
        <p>时序约束是分析前提，不是“让工具自动跑快”的开关。主时钟、生成时钟、输入/输出延迟及例外路径都必须反映真实接口关系。错误地把路径设为 false path，可能让真正的功能问题不再出现在报告里。</p>
        <div class="callout"><b>建立直觉：</b>同步路径按最大延迟和时钟周期预算检查；保持路径看最小延迟。遇到负裕量，先读路径起点、终点、逻辑级数和时钟关系，再决定是改架构、流水化、优化约束还是修复时钟结构。</div>` },
      { id: "fsm", title: "4. 有限状态机（FSM）", body: `
        <p>有限状态机由<strong>状态寄存器、下一状态逻辑、输出逻辑</strong>组成。它把协议或控制流程表示为有限个命名状态，并按输入条件转移。状态机适合握手、包解析、初始化控制和多阶段运算的调度。</p>
        <p>Moore 型输出只由当前状态决定，通常更容易保证输出稳定；Mealy 型输出由状态和当前输入共同决定，可能减少一个周期的响应延迟，但要仔细处理输入毛刺和组合路径。二者也可以混合使用。</p>
        <p>状态编码有不同资源与时序权衡。二进制编码使用较少触发器，但译码逻辑可能更多；one-hot 编码每个状态一位，在状态数较少、时序优先时可能更快，但占用更多寄存器。最终映射以综合结果为准，不应仅凭编码形式推断性能。</p>
        <div class="flow"><span>IDLE</span><i>start</i><span>LOAD</span><i>loaded</i><span>RUN</span><i>done</i><span>DONE</span></div>
        <ul><li>为状态寄存器定义明确复位状态。</li><li>给组合型 next-state 和输出逻辑设置默认赋值。</li><li>对非法/未使用状态定义安全恢复行为，并验证复位释放与输入边界。</li><li>在 testbench 中覆盖每条转移、保持条件和异常顺序。</li></ul>` },
      { id: "cdc", title: "5. 时钟域与跨时钟域（CDC）", body: `
        <p>两个时钟只要频率或相位没有被工具确认存在固定关系，就应视为异步时钟域。一个域的信号直接送入另一个域的触发器，可能在采样边沿附近变化，使触发器进入亚稳态。亚稳态不能通过 RTL 仿真可靠复现，必须用结构化 CDC 方法降低传播风险。</p>
        <p>对<strong>单比特、慢变化电平</strong>，常用目的时钟域两级同步器：第一级承受亚稳态风险，第二级为其留出解析时间。同步器不能保证逻辑上不漏掉窄脉冲；如果源脉冲比目的时钟周期短，应使用脉冲展宽、toggle 编码或请求/应答握手。</p>
        <div class="code-wrap"><div class="code-label">单比特电平同步器 · 目的时钟域</div><pre><code>always_ff @(posedge dst_clk) begin
  sync1 &lt;= src_level;
  sync2 &lt;= sync1;
end
assign dst_level = sync2;</code></pre></div>
        <p>多比特数据总线不能把每一位简单地各自串两个触发器：各位可能在不同周期被采样，形成不存在的混合字。持续流数据通常使用异步 FIFO（双口存储器、跨域指针和 Gray 码同步）；低速控制传输可以用握手协议，让数据稳定窗口覆盖目的域采样过程。</p>
        <p>CDC 设计还要检查复位释放、脉冲宽度、吞吐率和背压。使用工具的 CDC 分析定位跨域路径，对每个告警确认采取了哪一种协议，不要以“仿真没报错”作为安全证明。</p>
        <div class="callout good"><b>选型速记：</b>单比特电平用同步器；短脉冲用 toggle/握手；连续多比特流用异步 FIFO。具体方案必须满足两端时钟速率与数据保持条件。</div>` }
    ],
    takeaways: ["组合逻辑描述当前输入到输出的计算，时序逻辑描述跨周期保存的状态。", "建立与保持是两个不同的时序约束；降低频率只可能改善建立裕量。", "FSM 用状态寄存器与转移逻辑表达控制流程。", "CDC 必须依据信号类型选择同步器、握手或异步 FIFO。"]
  },
  "rtl-toolchain": {
    group: "path", label: "PHASE 02 · RTL & TOOLCHAIN", title: "RTL 与工具链", time: "约 11 分钟",
    intro: "用可综合 RTL 描述硬件，用仿真验证行为，再通过约束、综合和实现把逻辑映射到器件。掌握语言语义和工具流程，才能把波形、报告和板级现象串成可定位的问题链。",
    goals: ["区分可综合 RTL 与 testbench 代码", "理解组合/时序过程及常见推导陷阱", "建立仿真、约束、综合、实现的闭环", "知道如何从报告和 ILA 开始排查"],
    sections: [
      { id: "rtl-model", title: "1. RTL 描述的是硬件，不是顺序脚本", body: `
        <p>Verilog/SystemVerilog 的 RTL 描述寄存器、组合逻辑、存储器和它们之间的连接。并发过程会同时工作；时钟过程在指定边沿更新寄存器。写代码时要始终问：这段描述最终应形成什么硬件结构？</p>
        <p>组合过程要让输出在所有分支都被赋值；时序过程使用非阻塞赋值表达寄存器更新。位宽和有符号性必须明确：表达式扩展、截断和符号扩展都可能改变算法结果，尤其是乘加、移位和常量比较。</p>
        <div class="code-wrap"><div class="code-label">时序过程与组合过程的基本分工</div><pre><code>always_comb begin
  next_state = state;
  if (advance) next_state = RUN;
end

always_ff @(posedge clk) begin
  if (!rst_n) state &lt;= IDLE;
  else        state &lt;= next_state;
end</code></pre></div>
        <p>综合器可能推导出触发器、锁存器、RAM、DSP 或组合逻辑。动态数组访问、延时语句、文件操作等常用于 testbench，却通常不适用于可综合 RTL；不同 FPGA 工具支持的 SystemVerilog 子集也有差别，应遵循项目工具版本的综合规则。</p>` },
      { id: "simulation", title: "2. 仿真与自检 testbench", body: `
        <p>仿真用于检查设计在给定输入序列下的逻辑行为。一个有效 testbench 通常包含时钟/复位生成、输入驱动、输出检查、超时退出和结果统计。随机激励可以扩大覆盖，但应设置可复现的 seed，并对协议边界做定向测试。</p>
        <div class="code-wrap"><div class="code-label">自检思想示意 · 用参考模型检查输出</div><pre><code>for (int n = 0; n &lt; N; n++) begin
  drive_input(vector[n]);
  @(posedge clk);
  if (valid_out &amp;&amp; data_out !== expected[n])
    $error("mismatch at sample %0d", n);
end</code></pre></div>
        <p>流水线会引入延迟，valid、数据和标签要一起对齐。测试应明确接口的采样时刻、允许的 backpressure、复位中断行为和首个有效输出的周期。波形适合探索问题，自检结果则让回归可以自动判定通过或失败。</p>
        <div class="callout"><b>重要：</b>RTL 仿真通过不等于时序通过，也不等于板级 I/O 与时钟配置正确。功能、时序和硬件集成需要不同的验证证据。</div>` },
      { id: "constraints", title: "3. 时钟与 I/O 约束", body: `
        <p>时序分析只有在约束正确时才有意义。先定义真实输入时钟及其周期、波形和不确定度；若存在 PLL/MMCM 派生时钟，应确认工具识别了时钟关系。外部器件到 FPGA 的输入延迟、FPGA 到外设的输出延迟，也应按板级时序预算建模。</p>
        <p>约束要与接口协议、板级走线和器件手册一致。多时钟设计应明确哪些时钟同步、哪些异步，并检查时钟组、生成时钟以及 CDC 例外是否匹配实际设计。不要为了消除红色告警而随意设置 false path 或过大的时钟周期。</p>
        <div class="callout good"><b>建议流程：</b>先列出板上时钟源、外部输入/输出接口和派生时钟，再写约束；实现后用时钟报告、未约束路径检查和路径详情反向审查模型是否完整。</div>` },
      { id: "flow", title: "4. 综合、实现与板级调试", body: `
        <div class="flow"><span>RTL / IP</span><i>→</i><span>综合</span><i>→</i><span>布局布线</span><i>→</i><span>时序与 DRC</span><i>→</i><span>Bitstream</span><i>→</i><span>上板验证</span></div>
        <p><strong>综合</strong>将 RTL 转成器件逻辑资源网表；<strong>实现</strong>把网表映射到实际位置并布线，考虑布局、时钟和物理延迟。每一步都可能发现不同问题：综合看到锁存器、未驱动端口或资源意外增长；实现看到拥塞、时钟错误或负时序裕量。</p>
        <p>重点报告包括资源利用率、时钟、时序路径、DRC 和未约束路径。先找最差路径的起点/终点、数据路径逻辑和时钟关系，再决定是否加流水线、重构运算、调整扇出或修正约束。</p>
        <p>板级调试时用 ILA 捕获内部 valid/ready、状态机、错误标志和关键数据。触发条件应尽量定位到首次偏离预期的事件；同时核对引脚约束、电平标准、复位、外部时钟质量与 Bitstream 对应版本。</p>
        <ul><li>让仿真、综合与实现使用同一份受版本控制的 RTL 和约束。</li><li>保存工具版本、器件型号、构建脚本和关键报告。</li><li>先判断问题是功能、约束/时序、资源还是板级接口，再选择调试手段。</li></ul>` }
    ],
    takeaways: ["可综合 RTL 是硬件结构描述；仿真专用代码不要混入综合设计。", "自检 testbench 要覆盖复位、边界、延迟和握手，不只是观察波形。", "约束错误会造成错误的时序结论；未约束路径必须处理。", "从最差时序路径、资源报告和 ILA 证据建立调试闭环。"]
  },
  "algorithm-hardware": {
    group: "path", label: "PHASE 03 · ALGORITHM TO HARDWARE", title: "算法硬件化", time: "约 10 分钟",
    intro: "把软件算法映射为并行数据通路：明确数值精度和位宽，安排流水线和存储访问，再在吞吐、延迟、资源与功耗之间做取舍。重点不是把代码翻译成 RTL，而是重新设计适合硬件的数据流。",
    goals: ["将浮点算法转成可验证的定点模型", "理解流水线延迟与吞吐率、II 的区别", "估算乘加、存储和带宽的资源成本", "以位精确模型验证硬件化结果"],
    sections: [
      { id: "fixed-point", title: "1. 定点数、范围与误差预算", body: `
        <p>浮点数动态范围大、开发方便，但在 FPGA 上未必适合高吞吐低成本实现。定点数使用固定二进制缩放表示：若整数码值为 <code>q</code>、小数位数为 <code>F</code>，实际值可理解为 <code>x = q × 2^-F</code>。工程中常见 Q 格式的整数位/小数位记法存在不同约定，因此文档必须写清总位宽、符号位和小数位数。</p>
        <p>定点化先做范围分析：计算输入、累加中间值和输出的最小/最大范围，确定需要多少整数位；再分配小数位满足量化噪声预算。乘法结果的小数位通常是操作数小数位之和，累加若不扩展位宽则容易溢出。</p>
        <div class="table-wrap"><table><thead><tr><th>策略</th><th>优点</th><th>需检查</th></tr></thead><tbody>
          <tr><td>截断</td><td>简单、逻辑开销较小</td><td>误差可能偏置，尤其连续迭代时</td></tr>
          <tr><td>四舍五入</td><td>统计误差通常更均衡</td><td>增加舍入逻辑，注意负数规则</td></tr>
          <tr><td>回绕溢出</td><td>硬件自然行为，成本低</td><td>超范围会产生大幅错误</td></tr>
          <tr><td>饱和溢出</td><td>限制在最大/最小表示值</td><td>增加比较与选择逻辑</td></tr>
        </tbody></table></div>
        <p>用 MATLAB、Python 或 C++ 建立位精确参考模型：在与 RTL 相同的每个节点执行量化、舍入和溢出策略，再用误差分布、峰值误差和系统级指标（如 EVM、PSNR）比较浮点基准。</p>` },
      { id: "pipeline", title: "2. 并行化、流水线与吞吐率", body: `
        <p>空间并行让多个运算单元同时处理数据；时间复用让一个单元分时处理多个样本。流水线则在长数据路径中插入寄存器，把组合计算分成多个阶段。流水线通常增加首样本延迟，但稳定后可以每周期输出一个样本。</p>
        <p><strong>Latency</strong>是一个输入经过设计到结果可见的周期数；<strong>throughput</strong>是单位时间处理的样本数；<strong>II（Initiation Interval）</strong>是相邻两次启动之间的周期数。流水线深度为 8 的模块仍可能做到 II=1；这意味着结果要经过 8 级，但管线填满后每周期都能接收/输出一组数据。</p>
        <div class="flow"><span>输入样本</span><i>→</i><span>乘法阶段</span><i>→</i><span>累加阶段</span><i>→</i><span>舍入/截位</span><i>→</i><span>输出</span></div>
        <p>限制 II 的原因包括资源共享带来的依赖、循环携带依赖、存储器端口数不足和握手停顿。算法重排、数组分区、复制运算单元和局部缓存可能提升吞吐，但会增加 DSP、LUT 或 BRAM 使用量。</p>
        <div class="callout"><b>架构决策先算账：</b>给出输入采样率、允许延迟、目标时钟和可用资源，再选择并行度与复用因子。不要只看 HLS 报告中的一个“延迟”数字。</div>` },
      { id: "resources", title: "3. DSP、BRAM、LUT 与数据移动", body: `
        <p>乘加运算优先检查是否能映射到器件 DSP slice；滤波器系数、并行乘法器数量和累加宽度都会影响 DSP 使用。小型常量乘法有时能映射到移位加法，但需要由综合报告确认面积与频率是否合适。</p>
        <p>片上 BRAM/URAM 端口有限，常常比算术运算更早成为瓶颈。多个并行读写端口可能需要 bank 分割、复制存储或更高频率时分复用；外部 DDR 带宽还要考虑突发效率、仲裁、读写切换和协议开销。</p>
        <p>每增加一级流水线都可能增加寄存器、时钟负载和布线需求。高扇出控制信号、宽总线跨区域、过度并行和不连续存储访问会增加布局布线压力，因此架构评估要同时看综合估算和实现后报告。</p>
        <div class="callout good"><b>数据流原则：</b>尽量让数据靠近计算单元复用，减少不必要的外部搬运；先分析每个输入/输出样本需访问几次内存，再判断设计是算力受限还是带宽受限。</div>` },
      { id: "verification", title: "4. 从模型到实现的验证闭环", body: `
        <p>硬件化验证分层进行：算法浮点基准确认数学结果；定点位精确模型确认量化误差；RTL 仿真确认时序、握手和边界行为；综合/实现确认资源与时序；最后上板用已知数据和 ILA 验证物理链路。</p>
        <ul><li>对随机输入与极值输入都做比对，重点覆盖正负满量程、舍入边界、饱和点和系数极值。</li><li>比较流水输出时，要根据 latency 对齐 valid 与数据；不要把周期错位误判为算术错误。</li><li>记录每一级位宽、缩放、小数位、截位位置和溢出策略，形成可复现的定点规格。</li><li>报告资源和时序时标明器件、时钟、工具版本与约束条件。</li></ul>
        <p>HLS 可以从 C/C++ 算法生成 RTL，但不会自动替你决定所有架构。用 C 仿真验证功能，用综合报告确认 II、延迟和资源，再通过 RTL 协同仿真与实现报告检查转换后的行为和物理可行性。</p>` }
    ],
    takeaways: ["定点化从数值范围与误差预算开始，不能只靠随意缩短位宽。", "流水线延迟、吞吐率与 II 是不同指标。", "存储带宽和端口冲突常是架构瓶颈，不只是乘法器数量。", "用位精确模型、RTL 仿真、实现报告和上板测试形成闭环。"]
  },
  "system-integration": {
    group: "path", label: "PHASE 04 · SYSTEM INTEGRATION", title: "系统与应用", time: "约 10 分钟",
    intro: "把算法 IP 放进可工作的 FPGA 系统：选择合适的总线协议，规划 DMA 与 DDR 数据流，处理时钟复位和跨域，再用端到端测试确认板级接口、数据格式与性能都符合预期。",
    goals: ["分辨 AXI-Lite、AXI-Stream 与内存映射接口", "估算 DMA 和 DDR 的数据带宽", "规划时钟、复位和数据域边界", "建立从软件控制到算法输出的系统验证"],
    sections: [
      { id: "interfaces", title: "1. 选择接口：控制、流与存储器", body: `
        <div class="table-wrap"><table><thead><tr><th>接口类型</th><th>适合做什么</th><th>常见注意事项</th></tr></thead><tbody>
          <tr><td>AXI4-Lite</td><td>配置寄存器、状态读取、小量控制</td><td>地址映射、读写响应、软件可见的复位默认值</td></tr>
          <tr><td>AXI4-Stream</td><td>连续样本、像素、包数据流</td><td>valid/ready 背压、TLAST 边界、TKEEP 与 TUSER 约定</td></tr>
          <tr><td>AXI4 Memory-Mapped</td><td>访问 DDR 或内存映射外设</td><td>突发长度、对齐、仲裁、 outstanding 与缓存一致性</td></tr>
        </tbody></table></div>
        <p>AXI-Stream 的一次传输在 <code>TVALID</code> 和 <code>TREADY</code> 同周期为高时发生。发送方在 <code>TVALID</code> 拉高后，必须在被接收前保持数据及相关 sideband 稳定。下游背压会让传输暂停，因此每一级流处理模块都要验证 ready 的传播和缓冲深度。</p>
        <p>把控制面和数据面分开通常更清晰：软件经 AXI-Lite 写配置、启动和读状态；高速样本走 Stream；DMA 在 Stream 与外部存储之间搬运数据。接口字段含义要写进 IP 文档，而不是依赖口头约定。</p>` },
      { id: "dma-ddr", title: "2. DMA、DDR 与带宽预算", body: `
        <p>系统带宽先从数据率估算。若每秒处理 <code>R</code> 个样本、每样本 <code>B</code> bit，则单向原始负载是 <code>R × B</code> bit/s；例如 100 MS/s、每样本 16 bit 的单路数据约为 1.6 Gbit/s（200 MB/s），实际系统还需要考虑通道数、元数据和协议效率。</p>
        <p>DMA 通过描述符或寄存器配置搬运缓冲区。检查地址对齐、突发边界、buffer 生命周期、缓存维护和中断/轮询策略。处理器与 PL 共享缓存时，系统可能要求 flush/invalidate；这取决于处理器、互连和内存属性配置。</p>
        <p>DDR 峰值带宽不等于可持续有效带宽。小碎片事务、读写频繁切换、并发主设备争用和低效率突发都会降低实际吞吐。尽量使用足够大的连续块、双缓冲或多缓冲，并用性能计数器和实际数据率验证设计。</p>
        <div class="callout"><b>缓冲深度：</b>FIFO 用来吸收速率短时不匹配。按最坏的服务延迟估算所需深度，并在系统中监测 overflow/underflow；平均带宽够，不代表瞬时峰值一定能接住。</div>` },
      { id: "clock-reset", title: "3. 时钟、复位与域划分", body: `
        <p>把模块按时钟域画成系统图，标明每个时钟来源、频率、相位关系和跨域信号。时钟切换、PLL/MMCM 锁定和复位释放时的行为都属于系统设计的一部分。</p>
        <p>各同步时钟域通常需要受控的复位释放；跨异步域的单比特控制用同步器，多比特或连续数据流用握手/异步 FIFO。复位期间是否允许 AXI 传输、FIFO 指针如何初始化、丢弃中的帧如何恢复，都要形成明确协议。</p>
        <p>复位不是随便加在每个寄存器上的信号：大规模异步复位树会带来布线和释放时序负担。只复位必须确定的控制状态，数据通路中无需复位的寄存器可结合 valid/初始化协议处理，但需确认仿真和工具语义一致。</p>` },
      { id: "bringup", title: "4. 集成、上板与端到端验证", body: `
        <ol><li>先独立验证算法 IP：输入已知向量，检查输出、延迟和边界。</li><li>验证寄存器映射与软件驱动：读写 ID、配置、状态和错误位。</li><li>验证 AXI Stream/DMA：用固定数据块检查顺序、字节序、对齐、TLAST 和传输长度。</li><li>最后连通真实 ADC/DAC、视频、网络或处理器通路，逐段比对并监视 FIFO 与错误计数器。</li></ol>
        <p>ILA 应观察接口握手、同步后的状态、FIFO 水位和数据标志；如果错位发生在接口边界，先确认时钟和有效信号是否正确，再检查算法运算。软件日志和 PL 波形最好共享包序号、帧号或时间戳，便于端到端关联。</p>
        <div class="callout good"><b>交付应包含：</b>系统框图、时钟/复位表、地址映射、数据格式、带宽预算、约束文件、构建脚本、已知测试向量与可复现的板级测试步骤。</div>` }
    ],
    takeaways: ["接口定义就是系统契约：位宽、时钟、握手和帧边界要明确。", "按实际数据率做 DMA/DDR 预算，不能用峰值带宽替代测量。", "时钟域、复位释放和 FIFO 错误处理都要纳入验证。", "逐段验证控制面、数据面和端到端系统，再定位板级问题。"]
  },
  "fpga-development": {
    group: "track", label: "ENGINEERING PRACTICE · FPGA DEVELOPMENT", title: "FPGA 开发实战", time: "约 11 分钟",
    intro: "把需求落成可复现、可回归的 FPGA 工程：从工程结构、模块接口和 testbench 开始，逐步完成约束、综合、实现、生成配置文件与板级调试。",
    goals: ["从需求拆出模块、时钟和接口约束", "搭建有自检能力的仿真环境", "正确使用综合与实现报告", "形成可版本控制和复现的交付工程"],
    sections: [
      { id: "plan", title: "1. 先定义规格，再写 RTL", body: `
        <p>动手之前先回答：输入输出是什么、每个字段多少位、数据速率是多少、延迟上限是多少、时钟来自哪里、复位如何释放、下游能否反压？把这些整理成接口表和时序图，能避免模块写完后才发现数据宽度或协议边界对不上。</p>
        <p>将算法模块按职责拆分：采集/接口适配、数据预处理、核心计算、缓存/搬运、控制与状态。定义握手、错误恢复和复位行为；跨团队接口还要明确符号格式、端序、定点缩放、valid 对齐和帧标记。</p>
        <div class="callout good"><b>规格中要可测：</b>例如“连续输入 1024 个样本，每周期最多一组，允许 ready 暂停，输出误差不超过 1 LSB，启动到首个结果不超过 N 周期”。</div>` },
      { id: "structure", title: "2. 工程结构与 RTL 编写", body: `
        <p>建议将源代码、仿真、约束、IP/Block Design、脚本和文档分目录保存；生成的中间文件放到独立 build 目录。顶层模块负责连接和时钟复位，不承担过多算法细节；每个可复用模块要有稳定的参数、端口和行为说明。</p>
        <p>RTL 使用明确的位宽、有符号类型和常量尺寸；组合逻辑完整赋值，时序逻辑使用非阻塞赋值。模块应提供可观测状态，例如计数器、错误标志、溢出标志或性能计数，方便 ILA 和软件诊断。</p>
        <p>IP 集成时核对器件系列、接口协议和 IP 版本；对动态生成的配置使用脚本或版本管理的工程定义，避免“只能在某台电脑上点出来”的工程状态。</p>` },
      { id: "verify", title: "3. 仿真、约束与报告", body: `
        <p>testbench 包含复位、正常序列、边界值、随机输入和异常握手；用参考模型自动比对而不只看波形。流水线按预期延迟对齐数据，文件输入和随机 seed 要便于复现。</p>
        <p>约束以目标板真实时钟和 I/O 时序为依据。检查时钟报告与未约束路径；综合后看资源、锁存器、推断 RAM/DSP 情况；实现后看 WNS/TNS、拥塞和 DRC。若负裕量，读清楚具体起终点与数据路径，再改设计或约束。</p>
        <div class="flow"><span>功能仿真</span><i>→</i><span>综合检查</span><i>→</i><span>实现及时序</span><i>→</i><span>板级回归</span></div>
        <p>常见问题包括 testbench 没有自检、时钟约束遗漏、复位极性不一致、位宽截断、仿真与综合对不齐、时钟域信号直接采样，以及用了错误版本的 bitstream。把这些纳入回归清单，能显著减少重复排查。</p>` },
      { id: "board-debug", title: "4. 上板调试与交付", body: `
        <p>首次上板建议先验证时钟、复位和最小数据通路，再逐层启用功能。使用 ILA 观察 valid/ready、计数器、FIFO 状态和算法输出；触发条件对准首个异常而不是错误持续后的晚期状态。</p>
        <p>板级输出若与 RTL 仿真不同，检查管脚位置、电平标准、时钟输入、复位来源、ADC/DAC 位对齐、采样边沿、数据端序和 CDC。对输入输出增加明确的计数和错误状态，尽可能把“偶发”转成可观察事件。</p>
        <ul><li>版本控制 RTL、约束、构建脚本、软件接口和测试向量。</li><li>记录 FPGA 型号、工具版本、参数和每次 bitstream 的提交标识。</li><li>交付仿真结果、实现报告、已知限制和板级复现步骤。</li></ul>` }
    ],
    takeaways: ["规格和接口先行，尤其明确时钟、位宽、有效信号和延迟。", "每个模块都应有可复现的自检仿真。", "时序报告要在真实约束下解释；通过综合不代表通过实现。", "脚本化、版本化的工程更容易协作与复现。"]
  },
  "digital-comms": {
    group: "track", label: "APPLICATION · DIGITAL COMMUNICATIONS", title: "数字通信与基带处理", time: "约 13 分钟",
    intro: "从比特到 I/Q 样本，再从受噪声影响的采样恢复符号：理解基带收发链路、数字调制、成形滤波、同步和信道编码，并看清各模块在 FPGA 上的数据率与精度要求。",
    goals: ["描绘发射与接收基带处理链路", "理解 QPSK/QAM、成形滤波和同步", "掌握 FIR/CIC 等滤波器的硬件要点", "建立定点与端到端误码验证"],
    sections: [
      { id: "chain", title: "1. 基带收发链路", body: `
        <p>典型数字发射链路包括：比特映射、可选信道编码、符号映射、过采样与脉冲成形，之后将 I/Q 基带信号送往 DAC 或数字上变频器。接收链路通常反向执行：数字下变频、匹配滤波、定时/载波同步、符号判决与解码。</p>
        <div class="flow"><span>比特 / FEC</span><i>→</i><span>QAM 映射</span><i>→</i><span>RRC 成形</span><i>→</i><span>DAC / 信道</span></div>
        <div class="flow"><span>ADC / DDC</span><i>→</i><span>匹配滤波</span><i>→</i><span>同步恢复</span><i>→</i><span>判决 / FEC</span></div>
        <p>QPSK 每个符号承载 2 bit；M 阶 QAM 每个符号承载 <code>log₂(M)</code> bit。更高阶调制频谱效率更高，但相邻星座点更近，对信噪比、相位误差、量化噪声和非线性失真更敏感。</p>
        <p>每个模块的 valid、符号序号、帧边界、I/Q 配对都要对齐。过采样率和滤波器群延迟会影响吞吐、缓存与同步，不应只用“符号率”作为 FPGA 设计带宽。</p>` },
      { id: "modem-filter", title: "2. 调制、成形滤波与数字下变频", body: `
        <p>星座映射把比特组转换成复数符号 <code>I + jQ</code>。脉冲成形滤波器限制信号带宽并控制码间干扰；常见根升余弦（RRC）滤波器通常在发射端和接收端各用一个匹配滤波器，二者级联形成升余弦响应。</p>
        <p>FIR 直接型结构包含延迟线、系数乘法和求和树。系数对称时可通过预加法减少乘法器；多相结构适合插值/抽取。CIC 适合大倍率抽取或插值，基本结构无乘法器，但会有较大位宽增长和通带下垂，通常配合补偿滤波器。</p>
        <p>数字下变频（DDC）常由 NCO 产生正交本振、复数混频、抽取滤波组成。NCO 相位累加器位宽决定频率分辨率，查表/LUT 或 CORDIC 决定幅相精度和资源；混频后的位宽与滤波器累加器都要做范围分析。</p>
        <div class="callout"><b>滤波器实现检查：</b>采样率、抽取倍率、通带/阻带边缘、纹波、系数量化、累加器增长位数、输出缩放和群延迟都要纳入规格。</div>` },
      { id: "sync", title: "3. 定时与载波同步", body: `
        <p>接收机看到的采样时钟、载波频率和相位通常不完全理想。定时同步需要找到符号的最佳采样时刻；载波同步则估计频率偏差和相位偏差。同步误差会使星座旋转、扩散或采样点偏离眼图中心，后续判决错误随之增加。</p>
        <p>载波恢复常由相位检测器、环路滤波器和 NCO 组成。QPSK Costas 环可利用判决/非判决相位误差驱动 NCO；定时恢复可用 Gardner 等误差检测器并调整插值相位。环路带宽、环路延迟、捕获范围、固定点系数和信号 SNR 需要联合仿真选择。</p>
        <p>同步环往往带有反馈依赖，不能只看组合乘加数。检查环路每个更新周期的延迟是否允许目标采样速率，并把 NCO、插值滤波和环路滤波的位宽误差纳入闭环模型。</p>
        <div class="callout good"><b>仿真要加入现实误差：</b>频率偏差、相位偏差、采样时钟偏移、AWGN 和幅度变化。只在理想对齐的星座上测试，无法验证同步环的捕获和跟踪能力。</div>` },
      { id: "fec-fixed", title: "4. 定点实现、FEC 与端到端验证", body: `
        <p>卷积码、LDPC、Polar 等信道编码提高抗噪能力，但带来吞吐、存储和迭代次数的权衡。例如迭代译码器需要检查节点更新顺序、消息位宽、饱和/截断和中间存储访问；吞吐评估应同时看译码率、迭代上限与最差帧延迟。</p>
        <p>对全链路建立 bit-accurate 模型：定义调制映射、滤波系数、量化点和饱和方式；随机化信道与时钟误差；比对 BER/EVM 曲线和硬件输出。为每级保留可导出的测试向量，方便定位链路中的第一个偏差。</p>
        <ul><li>符号率、采样率和并行 lane 数决定每周期必须处理的数据量。</li><li>I/Q 通道、valid 与帧/符号标志必须同延迟传递。</li><li>比较 BER 时给出信道模型、帧长、SNR 点和误码统计置信度。</li></ul>` }
    ],
    takeaways: ["通信基带是有严格速率与时序关系的模块链。", "滤波、同步和译码的延迟/位宽会共同影响系统性能。", "同步环必须在频率偏差、相位和噪声下验证。", "用端到端 BER/EVM 和逐级 bit-accurate 检查证明实现正确。"]
  },
  "wireless-phy": {
    group: "track", label: "APPLICATION · WIRELESS PHY", title: "无线物理层算法", time: "约 13 分钟",
    intro: "围绕 OFDM、多天线和信道编码，了解现代无线物理层的发送接收数据流、主要算法依赖与并行实现方式。重点理解标准参数化、子载波映射、信道估计及高吞吐译码如何影响硬件架构。",
    goals: ["掌握 OFDM 发射/接收处理顺序", "理解导频、信道估计与均衡的关系", "识别 MIMO 检测和 FEC 的存储/吞吐压力", "建立可参数化的物理层验证方法"],
    sections: [
      { id: "ofdm", title: "1. OFDM：子载波并行传输", body: `
        <p>OFDM 将宽带信道分解为多个窄带子载波。发送端对频域子载波符号做 IFFT 得到时域符号，再添加循环前缀（CP）；接收端去除 CP 后做 FFT，恢复每个子载波的数据。循环前缀在长度足以覆盖有效信道时，可把多径卷积近似转化为子载波上的复数乘法。</p>
        <div class="flow"><span>编码 / 交织</span><i>→</i><span>子载波映射</span><i>→</i><span>IFFT</span><i>→</i><span>CP + 发射</span></div>
        <div class="flow"><span>采样 / 同步</span><i>→</i><span>去 CP</span><i>→</i><span>FFT</span><i>→</i><span>估计 / 均衡 / 解映射</span></div>
        <p>实际帧还包含导频、保护子载波、直流子载波和控制字段。FFT 点数、子载波间隔、CP 长度和符号周期由系统配置决定；频偏会造成公共相位误差和子载波间干扰，需要同步与跟踪处理。</p>
        <p>硬件实现常使用流式 FFT IP 或定制蝶形流水线。需要清楚输入输出顺序、自然序/位反转序、缩放策略、溢出行为和 valid 延迟，并为每个帧边界管理配置和元数据。</p>` },
      { id: "channel", title: "2. 导频、信道估计与均衡", body: `
        <p>在 OFDM 子载波上插入已知导频，接收机可用接收导频与已知发送导频的比值估计信道频响。导频间隔、移动速度和信道频率选择性共同决定插值误差；可以在频域/时域做插值或平滑，但会增加乘加和缓存需求。</p>
        <p>单流频域均衡的基本关系可写为 <code>Y[k] = H[k]X[k] + N[k]</code>。零迫均衡用 <code>Y/H</code> 消除信道影响，但在深衰落处会放大噪声；MMSE 均衡把噪声方差纳入权衡，通常需要额外乘加和系数管理。</p>
        <p>固定点实现需要保护除法/倒数运算的动态范围，定义信道估计平滑、幅度归一化和异常子载波处理。对每个符号同时携带子载波索引、导频标记和有效状态，避免数据与信道估计错位。</p>` },
      { id: "mimo-fec", title: "3. MIMO 检测与信道编码", body: `
        <p>MIMO 在多个发射和接收天线间形成空间复用或分集。接收向量模型常写作 <code>y = Hx + n</code>。线性 ZF/MMSE 检测实现相对直接，但矩阵运算、矩阵条件数和天线规模会显著影响复杂度；Sphere decoding 等算法复杂度与信道条件、调制阶数有关，硬件需定义最大搜索或延迟策略。</p>
        <p>软判决解映射向译码器提供每个编码比特的似然信息，而不是只有 0/1 硬判决。LDPC/Polar 等译码器需要大量中间消息、存储读写和迭代调度。吞吐设计要明确并行度、码块大小、迭代上限、存储 bank 和最差完成时间。</p>
        <div class="callout"><b>分层设计：</b>先在浮点参考链路验证算法，再逐级冻结接口与数值格式；不要在信道估计、MIMO 检测和译码同时变化时做一体化调试。</div>` },
      { id: "architecture", title: "4. 物理层架构与验证", body: `
        <p>把链路分成采样/同步、FFT、频域处理、解映射和 FEC 等有明确吞吐边界的模块。每个模块标注峰值采样率、平均码率、缓存大小、最大 backpressure 和允许延迟。慢速控制路径与高速数据路径分开。</p>
        <p>物理层通常按帧配置：MCS、FFT/CP 模式、天线数、子载波分配和编码参数。配置要与对应帧绑定，在流水线内随元数据传递；否则一个模式切换可能把旧配置应用到新数据。</p>
        <ul><li>用已知波形测试 FFT 顺序、幅度缩放和 CP 边界。</li><li>逐级比对信道估计、均衡星座、软信息和译码结果。</li><li>覆盖频偏、多径、多普勒、噪声、失真和极端信道条件。</li><li>报告吞吐/误码时说明标准参数、数据格式、时钟和迭代配置。</li></ul>` }
    ],
    takeaways: ["OFDM 通过 IFFT/FFT 实现子载波调制，但同步和帧边界同样关键。", "信道估计质量直接影响均衡，深衰落下 ZF 会放大噪声。", "MIMO 与 FEC 的资源压力往往来自矩阵计算和中间存储。", "物理层模式配置应与帧数据一起流水传递并做端到端验证。"]
  },
  "image-video": {
    group: "track", label: "APPLICATION · IMAGE & VIDEO", title: "实时图像与视频处理", time: "约 12 分钟",
    intro: "从逐像素数据流构建实时图像处理流水线，理解视频时序、行缓存、窗口生成、卷积滤波与帧缓存之间的关系，并按照像素时钟和接口握手预算硬件吞吐。",
    goals: ["理解视频流中的像素、行、帧边界", "用行缓存构造邻域窗口", "实现滤波与色彩处理的数据通路", "计算像素吞吐和帧存储带宽"],
    sections: [
      { id: "video-stream", title: "1. 视频流、像素时钟与协议", body: `
        <p>视频流按扫描顺序逐像素传输。处理像素时要携带行/帧标志：AXI4-Stream Video 常用 <code>TVALID/TREADY</code> 传递有效像素，用 <code>TLAST</code> 标记一行结束，并通过 <code>TUSER</code> 等约定标记一帧开始（实际语义须遵循所用 IP/接口文档）。不能只关注 RGB 数据而丢掉同步信息。</p>
        <p>目标吞吐要以像素率估算。分辨率为 W×H、帧率为 F 时，活跃像素率是 <code>W × H × F</code>；消隐区、总线空拍和协议开销可能进一步增加所需链路时钟/带宽。若每像素 24 bit，帧缓存带宽还要乘以读写次数和 buffer 数量。</p>
        <p>握手暂停时，像素数据、行标志和帧标志必须一起保持稳定。支持 backpressure 的每级模块要正确处理 valid/ready，避免丢像素、重复像素或边界标志错位。</p>` },
      { id: "line-buffer", title: "2. 行缓存与滑动窗口", body: `
        <p>以 3×3 卷积为例，输出一个像素需要当前行以及前两行的邻域数据。逐帧存整幅图像会需要大量外部内存；利用两条行缓存和移位寄存器，可在像素流到来时形成滑动 3×3 窗口，存储需求从整帧降到大约两行像素加少量寄存器。</p>
        <div class="flow"><span>像素输入</span><i>→</i><span>行缓存 1 / 2</span><i>→</i><span>窗口移位寄存器</span><i>→</i><span>并行邻域算子</span></div>
        <p>每个新像素进入窗口时，历史行缓存读出对应列的像素，窗口各列同时移位。窗口在每行开头和结尾是不完整的，在前几行也没有足够历史数据；必须明确边界策略：补零、复制边界、镜像或只输出有效区域。</p>
        <p>行缓存的读写地址要随行有效像素计数推进，并在行末正确复位。背压时地址和窗口状态也必须暂停。图像宽度变化时，缓存深度和计数器范围必须匹配实际配置。</p>
        <div class="callout"><b>检查边界：</b>第一帧/第一行、行末最后一个像素、TLAST 与 TUSER 同时出现、ready 拉低后恢复、分辨率切换和复位中断。</div>` },
      { id: "operators", title: "3. 常见算子：滤波、边缘与色彩", body: `
        <p>卷积窗口中，像素与系数并行相乘后求和。均值滤波、锐化、Sobel/Prewitt 梯度等线性算子适合流水化；高斯滤波可在核可分离时拆成水平和垂直两次一维滤波，减少乘法数量。系数常量化后可用对称性、移位加法或 DSP 资源优化。</p>
        <p>边缘检测通常从水平/垂直梯度 <code>Gx</code>、<code>Gy</code> 得到梯度幅度和方向。用平方和开根号较精确但成本高；近似幅度可采用 <code>max(|Gx|,|Gy|)+α·min(|Gx|,|Gy|)</code>，但要验证图像质量误差。RGB/YUV 等色彩空间转换是定点矩阵运算，必须核对范围、偏置和量化。</p>
        <p>图像算子的每一级都要处理分量位宽和饱和。像素乘系数后的累加位宽通常大于输入位宽；如果截位太早会导致亮度/边缘误差，最终输出再按规格剪裁到像素范围。</p>` },
      { id: "frame-buffer", title: "4. 帧缓存、带宽与图像验证", body: `
        <p>需要帧同步、缩放、旋转或跨时钟显示时，通常使用 DDR 帧缓存。对 W×H、每像素 B bit、帧率 F 的一路视频，单次连续读或写的有效负载约为 <code>W × H × B × F</code> bit/s；读写各一次就至少需要双向总带宽，并留出突发效率与其他主设备的余量。</p>
        <p>验证时使用彩条、棋盘格、脉冲、单点、水平/垂直斜坡等图案，快速定位通道交换、偏移、边界和舍入问题。用软件黄金模型逐像素比对；若流水线有延迟，按照 valid 和帧/行位置对齐再比较。</p>
        <ul><li>检查窗口数据与当前输出像素是否对齐。</li><li>统计每行像素数、每帧行数和丢帧/重复帧事件。</li><li>分别验证输入、输出视频时序与 DDR 读写路径。</li><li>在目标分辨率和帧率下运行持续压力测试。</li></ul>` }
    ],
    takeaways: ["视频是带边界标志的实时流，不能只传像素值。", "行缓存让邻域运算不必保存整帧，但边缘和背压必须设计。", "像素位宽、累加位宽和边界策略决定图像质量。", "帧缓存带宽按分辨率、帧率、像素位宽和读写次数估算。"]
  },
  "radar-signal": {
    group: "track", label: "APPLICATION · RADAR DSP", title: "雷达信号处理", time: "约 13 分钟",
    intro: "从 ADC 回波采样到距离、多普勒和角度估计，串起脉冲压缩、距离-多普勒处理、CFAR 检测与波束形成。重点关注样本率、FFT 存储和实时数据流调度。",
    goals: ["区分距离处理与多普勒处理", "理解脉冲压缩和匹配滤波", "掌握距离-多普勒图与 CFAR 检测", "规划 ADC、缓存、FFT 与多通道数据流"],
    sections: [
      { id: "radar-chain", title: "1. 回波数据与处理链", body: `
        <p>雷达接收回波后，ADC 将模拟信号转为离散样本。处理链依据体制与应用不同而变化，但常见模块包括数字下变频、脉冲压缩/距离处理、慢时间多普勒处理、目标检测和角度估计。数据张量常包含“天线 × 脉冲 × 快时间采样”三个维度，存储布局决定数据搬运成本。</p>
        <div class="flow"><span>ADC / DDC</span><i>→</i><span>距离处理</span><i>→</i><span>多普勒处理</span><i>→</i><span>CFAR</span><i>→</i><span>目标参数</span></div>
        <p>在 FMCW 雷达中，发射线性调频信号与接收回波混频得到拍频信号，拍频与传播时延/距离相关；多 chirp 之间的相位变化用于估计多普勒。理想公式下距离与拍频相关、多普勒与慢时间频率相关，但实际标定还受斜率、采样率、chirp 时序和天线布局影响。</p>
        <p>ADC 接口首先要核实样本位宽、复数/实数格式、采样时钟和多通道相位对齐。任何上游丢样或通道错序都会污染后续 FFT 与角度估计。</p>` },
      { id: "range-compression", title: "2. 距离处理与脉冲压缩", body: `
        <p>脉冲雷达通过匹配滤波提升回波检测能力：滤波器系数与发射波形的时间反转共轭相关。长脉冲提供能量，压缩后得到较窄相关峰；滤波器长度与样本率决定计算量和距离单元数。</p>
        <p>FMCW 距离 FFT 常沿每个 chirp 的快时间样本维执行；脉冲压缩也可能采用时域 FIR 或频域乘法实现。频域实现包含 FFT、频谱乘系数和 IFFT，适合较长滤波，但要考虑块处理延迟、重叠保存/重叠相加和缓存容量。</p>
        <p>FFT 的幅度缩放、窗函数、输入排列、实数/复数格式和饱和策略要用已知频率/延迟的回波向量验证。检测门限前通常还需去除直流、静态杂波或应用窗函数，这些步骤都会改变噪声统计。</p>` },
      { id: "doppler-cfar", title: "3. 多普勒处理与 CFAR", body: `
        <p>对同一距离单元跨多个脉冲或 chirp 的复数样本做慢时间 FFT，可得到多普勒频谱。二维距离-多普勒图由快时间和慢时间两次变换形成。FFT bin 到物理距离/速度的映射依赖采样率、chirp 斜率、脉冲重复频率和载频等系统参数。</p>
        <p>CFAR（恒虚警率）检测在待检测单元周围选取训练单元估计局部噪声/杂波功率，再按目标虚警率计算阈值。保护单元避免目标能量泄漏到噪声估计。CA-CFAR 对均匀背景较有效；杂波边缘或多个目标时，OS-CFAR 等统计策略可能更稳健，但实现复杂度和排序开销不同。</p>
        <p>定点 CFAR 要明确功率计算、累加位宽、阈值系数格式、平均除法和边界单元处理。用噪声、单目标、邻近多目标和杂波边缘等场景统计 Pd/Pfa，而不是只用一幅理想图验证。</p>
        <div class="callout"><b>数据组织关键：</b>距离 FFT 后的数据如何转置/缓存为慢时间连续访问，常决定 DDR 流量和系统瓶颈。提前设计矩阵存储顺序和双缓冲时序。</div>` },
      { id: "angle-implementation", title: "4. 测角、波束形成与实时实现", body: `
        <p>多天线阵列的角度估计依赖阵元间相位差和阵列几何。波束形成对各阵元信号乘以复权重并求和；常规波束扫描可对预定义方向应用权值。自适应算法可能需要协方差矩阵估计和矩阵求解，计算与存储显著高于固定权值求和。</p>
        <p>FPGA 数据流设计应明确每个距离-多普勒单元的多天线样本是否可同时到达。并行阵元数越多，复数乘法和汇聚树越大；采用时分复用可以降低资源，但会增加处理周期并要求缓存保留样本。</p>
        <ul><li>通过带已知延迟和频率的合成回波验证距离/速度 bin。</li><li>检查 FFT 级联的缩放、溢出和旁瓣窗函数影响。</li><li>监视 ADC 丢样、FIFO 水位、帧序号和处理延迟。</li><li>用实现后的时序和持续输入测试证明满足实时性。</li></ul>` }
    ],
    takeaways: ["雷达处理的数据通常是多维的，存储顺序和搬运决定处理效率。", "距离与多普勒使用不同数据维度，需明确 FFT 轴和物理参数映射。", "CFAR 的训练/保护单元、噪声估计与边界策略决定检测性能。", "用多场景回波与噪声统计验证检测率、虚警率和实时性。"]
  },
  "fpga-ai": {
    group: "track", label: "APPLICATION · AI ACCELERATION", title: "FPGA 上的 AI 加速", time: "约 12 分钟",
    intro: "把神经网络的矩阵乘和卷积映射到 FPGA 并行数据通路。理解量化精度、乘加阵列、片上缓存与外部带宽之间的制约，建立从模型层到可验证硬件吞吐的评估方法。",
    goals: ["理解卷积/矩阵乘的运算与数据复用", "掌握低精度量化和累加位宽", "比较并行阵列、缓存和数据流架构", "测量吞吐、延迟、带宽与精度的权衡"],
    sections: [
      { id: "compute", title: "1. 计算形态与并行维度", body: `
        <p>全连接层和卷积层的核心通常是乘加：<code>acc += input × weight</code>。卷积可转成矩阵乘视图，也可保留滑窗结构直接计算。FPGA 可以在输入通道、输出通道、空间位置和批次等维度上并行展开，具体选择受 DSP 数量、片上存储端口和目标时钟约束。</p>
        <p>并行阵列提高峰值算力，但需要同时喂入数据。若乘加单元空等权重或输入，计算资源利用率会很低；若外部 DDR 无法持续供数，继续加大阵列也不会提升实际吞吐。</p>
        <p>数据流架构尽量让权重和输入在片上复用。例如权重固定时可在多个空间位置重复使用；输入 tile 可被多个输出通道共享。缓存容量不够时要在 tile 大小、外部访存次数和片上资源间取舍。</p>` },
      { id: "quantization", title: "2. 量化、缩放与累加精度", body: `
        <p>量化把浮点值映射为有限整数表示。以仿射量化为例，实数近似为 <code>x ≈ scale × (q - zero_point)</code>。INT8 权重/激活可减少存储和数据带宽，并常更适合 FPGA 整数乘法，但精度取决于校准数据、量化粒度和网络分布。</p>
        <p>多个低位宽乘积累加时，累加器需要更宽位数。若 INT8 × INT8 后连续累加 K 项，最坏情况下的和范围会随 K 增大；需要从范围推导累加位宽，并明确是否饱和、截断、偏置融合和 requantization。只压缩输入/权重而忽略累加溢出会造成隐蔽的精度损失。</p>
        <p>per-tensor、per-channel scale 的硬件成本不同；per-channel 往往能改善权重精度，但需要按输出通道加载缩放因子。量化验证应比较浮点模型、量化软件模型和硬件输出，并使用代表性数据集统计准确率及逐层误差。</p>
        <div class="callout good"><b>验证分层：</b>先确认模型量化本身可接受，再验证整数算子位精确，最后检查数据布局、padding、stride 和激活/偏置融合没有改变语义。</div>` },
      { id: "architecture", title: "3. MAC 阵列、分块与存储", body: `
        <p>处理单元（PE）阵列执行并行 MAC。阵列形状决定每周期可处理的输入/输出通道数；更大的阵列需要更高的本地带宽和更复杂的广播/归约网络。权重驻留、输出驻留或输入驻留等数据流选择，决定哪类数据在 PE 内复用、哪类数据需要频繁搬运。</p>
        <p>tiling 将大张量分成可放入 BRAM/URAM 的块。双缓冲可让一个 buffer 计算、另一个 buffer 通过 DMA 预取，但只有计算时间与搬运时间能有效重叠时才带来收益。片上 RAM 的读写端口、bank 冲突和突发对齐都需要在架构阶段设计。</p>
        <p>层间融合可减少中间特征图回写 DDR，但会增加片上缓存需求并限制可融合的算子组合。模型图中存在残差、分支或动态 shape 时，还需要处理同步和 buffer 生命周期。</p>
        <div class="flow"><span>DDR / DMA</span><i>→</i><span>片上 tile buffer</span><i>→</i><span>并行 MAC 阵列</span><i>→</i><span>激活 / 重缩放</span><i>→</i><span>输出 buffer</span></div>` },
      { id: "performance", title: "4. 性能评估与工程落地", body: `
        <p>理论峰值 MAC/s 不等于模型实际性能。逐层记录操作数、位宽、tile、PE 并行度、II、实际时钟、资源使用和 DDR 字节数；用 profiler 或计数器测量空泡、等待和带宽。区分计算受限、访存受限和启动/同步开销受限的层。</p>
        <p>评估端到端延迟要包含输入预处理、数据搬运、所有网络层、后处理和接口等待。小 batch 场景下，流水线启动与 DMA 延迟可能占很大比例；纯粹增加算术并行度未必能改善用户可见时延。</p>
        <ul><li>对每个算子比较 golden 输出、整数参考输出和 FPGA 输出。</li><li>确认 padding、布局（NCHW/NHWC）、stride、bias 和激活顺序。</li><li>报告模型版本、量化配置、输入 shape、精度指标和测量边界。</li><li>检查实现后时钟、DSP/BRAM/LUT 使用和实际板级功耗/温度限制。</li></ul>
        <p>HLS、手写 RTL、厂商 AI 引擎或预构建 DPU 各有适用范围。选择时根据模型算子覆盖率、延迟目标、可维护性和平台工具链决定；评估必须基于实际实现报告和真实输入，而不是仅依据估算峰值。</p>` }
    ],
    takeaways: ["AI 加速的核心是乘加并行与数据复用，性能常受内存带宽约束。", "量化 scale、zero point、累加位宽和重缩放必须严格定义。", "PE 阵列、tile 与缓存需要协同设计，双缓冲要有实测收益。", "端到端延迟、精度和实现后资源才是有效的性能指标。"]
  }
};

const topicId = new URLSearchParams(window.location.search).get("topic");
const article = topics[topicId];
const header = document.getElementById("topicHeader");
const toc = document.getElementById("topicToc");
const content = document.getElementById("topicArticle");
const crumbTitle = document.getElementById("crumbTitle");
const parentLink = document.querySelector("#breadcrumbs a:nth-of-type(2)");

if (!article) {
  document.title = "专题未找到 · FPGA算法工程师";
  crumbTitle.textContent = "专题未找到";
  document.getElementById("topicLayout").innerHTML =
    '<section class="not-found"><h1>没有找到这个专题</h1><p>专题链接可能已失效。请返回主页，从学习路径或算法方向重新选择。</p><a href="index.html#path">返回 FPGA 学习主页 →</a></section>';
} else {
  document.title = `${article.title} · FPGA算法工程师`;
  crumbTitle.textContent = article.title;
  parentLink.href = article.group === "path" ? "index.html#path" : "index.html#tracks";
  parentLink.textContent = article.group === "path" ? "学习路径" : "算法方向";

  header.innerHTML = `
    <span class="kicker">${article.label}</span>
    <h1>${article.title}</h1>
    <p>${article.intro}</p>
    <div class="meta-row"><span>FPGA 知识专题</span><span>${article.sections.length} 个章节</span><span>${article.time}</span></div>`;

  toc.innerHTML = article.sections.map((section) =>
    `<a href="#${section.id}">${section.title}</a>`).join("");

  content.innerHTML = `
    <section class="goals" aria-labelledby="goalsTitle">
      <h2 id="goalsTitle">学完你将能够</h2>
      <ul>${article.goals.map((goal) => `<li>${goal}</li>`).join("")}</ul>
    </section>
    ${article.sections.map((section) =>
      `<section class="lesson" id="${section.id}"><h2>${section.title}</h2>${section.body}</section>`).join("")}
    <section class="takeaways">
      <h2>本专题要点</h2>
      <ul>${article.takeaways.map((item) => `<li>${item}</li>`).join("")}</ul>
    </section>
    <nav class="next-links" id="topicNavigation" aria-label="专题导航"></nav>`;

  const topicOrder = Object.keys(topics);
  const position = topicOrder.indexOf(topicId);
  const previous = topicOrder[position - 1];
  const next = topicOrder[position + 1];
  const navigation = document.getElementById("topicNavigation");
  navigation.innerHTML = `
    ${previous
      ? `<a href="learn.html?topic=${previous}"><small>← 上一个专题</small><strong>${topics[previous].title}</strong></a>`
      : '<a href="index.html#path"><small>← 返回主页</small><strong>学习路径与算法方向</strong></a>'}
    ${next
      ? `<a href="learn.html?topic=${next}"><small>继续学习 →</small><strong>${topics[next].title}</strong></a>`
      : '<a href="index.html#about"><small>完成专题 →</small><strong>返回公众号与主页</strong></a>'}`;

  const tocLinks = [...toc.querySelectorAll("a")];
  const sections = article.sections.map((section) => document.getElementById(section.id));
  if ("IntersectionObserver" in window) {
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          tocLinks.forEach((link) => {
            const active = link.hash === `#${entry.target.id}`;
            link.classList.toggle("active", active);
            if (active) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
          });
        }
      });
    }, { rootMargin: "-18% 0px -68% 0px" });
    sections.forEach((section) => sectionObserver.observe(section));
  }
}

function updateReadingProgress() {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
  document.getElementById("readingProgress").style.width = `${Math.min(100, Math.max(0, progress))}%`;
}

window.addEventListener("scroll", updateReadingProgress, { passive: true });
window.addEventListener("resize", updateReadingProgress);
updateReadingProgress();
