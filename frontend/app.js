(function () {
  const data = window.LOG_DATA;

  document.addEventListener('DOMContentLoaded', () => {
    const tickSelect = document.getElementById('tickSelect');
    const agentSelect = document.getElementById('agentSelect');
    // ▼▼▼ 修改开始 (1/5): 获取搜索框元素 ▼▼▼
    const agentSearch = document.getElementById('agentSearch');
    // ▲▲▲ 修改结束 (1/5) ▲▲▲
    const tickSummary = document.getElementById('tickSummary');
    const agentSubtitle = document.getElementById('agentModuleSubtitle');
    const agentContainer = document.getElementById('agentSubmodules');
    const environmentContainer = document.getElementById('environmentSubmodules');
    const actionContainer = document.getElementById('actionSubmodules');
    const systemContainer = document.getElementById('systemSubmodules');
    const logPanel = document.querySelector('.log-panel-content');
    const logPanelTick = document.getElementById('logPanelTick');
    const logPanelElement = document.getElementById('logPanel');
    const resizer = document.getElementById('panelResizer');

    // 添加拖动调整宽度功能
    let isResizing = false;
    let startX;
    let startWidth;

    resizer.addEventListener('mousedown', (e) => {
        isResizing = true;
        startX = e.clientX;
        startWidth = parseInt(window.getComputedStyle(logPanelElement).width, 10);
        document.body.classList.add('resizing');
    });

    document.addEventListener('mousemove', (e) => {
        if (!isResizing) return;
        
        const width = startWidth + (e.clientX - startX);
        const minWidth = 200;
        const maxWidth = window.innerWidth * 0.8;
        
        if (width >= minWidth && width <= maxWidth) {
            logPanelElement.style.width = width + 'px';
        }
    });

    document.addEventListener('mouseup', () => {
        isResizing = false;
        document.body.classList.remove('resizing');
    });

    if (!data || !Array.isArray(data.ticks)) {
      tickSummary.innerHTML = '<div class="placeholder">未找到日志数据，请先运行解析脚本。</div>';
      return;
    }

    const MODULE_CONFIG = {
      agent: {
        container: agentContainer,
        submodules: [
          { key: 'perceive', label: 'Perceive' },
          { key: 'plan', label: 'Plan' },
          { key: 'act', label: 'Act' },
          { key: 'reflect', label: 'Reflect' },
          { key: 'state', label: 'State' },
          { key: 'profile', label: 'Profile' },
        ],
      },
      environment: {
        container: environmentContainer,
        submodules: [
          { key: 'space_time', label: 'Space-Time' },
          { key: 'relationship', label: 'Relationship' },
        ],
      },
      action: {
        container: actionContainer,
        submodules: [
          { key: 'communicate', label: 'Communicate' },
          { key: 'tools', label: 'Tools' },
          { key: 'other', label: 'Other' },
        ],
      },
      system: {
        container: systemContainer,
        submodules: [
          { key: 'timer', label: 'Timer' },
          { key: 'messager', label: 'Messager' },
        ],
      },
    };

    const tickMap = new Map(data.ticks.map((tick) => [tick.key, tick]));

    let currentTickKey = null;
    let currentAgentId = '__all__';

    function formatAgentLabel(agentId) {
      return agentId === '__all__' ? '全部 Agent' : agentId;
    }

    function populateTickSelect() {
      tickSelect.innerHTML = '';
      data.ticks.forEach((tick) => {
        const option = document.createElement('option');
        option.value = tick.key;
        option.textContent = tick.label;
        option.dataset.run = tick.run;
        option.dataset.tick = tick.tick ?? '';
        tickSelect.appendChild(option);
      });
    }

    function findDefaultTickKey() {
      const prioritized = data.ticks.find((tick) => typeof tick.tick === 'number');
      return (prioritized || data.ticks[0] || {}).key || '';
    }

    // ▼▼▼ 修改开始 (2/5): 实现搜索过滤逻辑 ▼▼▼
    function updateAgentOptions(tickKey, preserveSelection = true) {
      const tick = tickMap.get(tickKey);
      if (!tick) return;

      const allAgents = tick.agent_ids || [];
      const query = agentSearch.value.trim().toLowerCase();
      const keywords = query.split(' ').filter(k => k);

      // 根据关键词过滤 agents
      const filteredAgents = keywords.length === 0
        ? allAgents
        : allAgents.filter(agentId => {
            const agentNameLower = agentId.toLowerCase();
            return keywords.every(keyword => agentNameLower.includes(keyword));
          });
      
      const previousAgentId = preserveSelection ? currentAgentId : '__all__';
      agentSelect.innerHTML = '';

      const allOption = document.createElement('option');
      allOption.value = '__all__';
      allOption.textContent = '全部 Agent';
      agentSelect.appendChild(allOption);

      filteredAgents.forEach((agentId) => {
        const option = document.createElement('option');
        option.value = agentId;
        option.textContent = agentId;
        agentSelect.appendChild(option);
      });

      // 如果之前的选项仍在过滤后的列表中，则保留
      if (filteredAgents.includes(previousAgentId)) {
        agentSelect.value = previousAgentId;
      } else {
        // 否则，重置为“全部 Agent”，并触发一次重绘
        agentSelect.value = '__all__';
        if (currentAgentId !== '__all__') {
          currentAgentId = '__all__';
          render();
        }
      }
    }
    // ▲▲▲ 修改结束 (2/5) ▲▲▲

    function createSummaryItem(label, value) {
      const wrapper = document.createElement('div');
      wrapper.className = 'summary-item';

      const title = document.createElement('span');
      title.className = 'summary-label';
      title.textContent = label;

      const content = document.createElement('span');
      content.className = 'summary-value';
      content.textContent = value;

      wrapper.append(title, content);
      return wrapper;
    }

    // ▼▼▼ 修改开始 (3/5): 精简摘要内容 ▼▼▼
    function renderSummary(tick) {
      tickSummary.innerHTML = '';
      const totalAction = Object.values(tick.action || {}).reduce((sum, arr) => sum + (arr?.length || 0), 0);
      const totalEnvironment = Object.values(tick.environment || {}).reduce((sum, arr) => sum + (arr?.length || 0), 0);

      // 只保留指定的摘要项
      const items = [
        createSummaryItem('Agent 数量', String((tick.agent_ids || []).length)),
        createSummaryItem('日志总数', String((tick.logs || []).length)),
        createSummaryItem('未分类', String((tick.uncategorized || []).length)),
        createSummaryItem('Environment 事件', String(totalEnvironment)),
        createSummaryItem('Action 事件', String(totalAction)),
      ];

      items.forEach((item) => tickSummary.appendChild(item));
    }
    // ▲▲▲ 修改结束 (3/5) ▲▲▲

    function renderModule(submoduleConfig, dataByKey) {
      const container = submoduleConfig.container;
      container.innerHTML = '';

      submoduleConfig.submodules.forEach(({ key, label }) => {
        const wrapper = document.createElement('div');
        wrapper.className = 'submodule';

        const heading = document.createElement('h3');
        heading.textContent = label;

        const count = document.createElement('span');
        count.className = 'submodule-count';
        const entries = (dataByKey && dataByKey[key]) || [];
        count.textContent = `(${entries.length})`;
        heading.appendChild(count);

        wrapper.appendChild(heading);

        if (entries.length === 0) {
          const placeholder = document.createElement('div');
          placeholder.className = 'placeholder';
          placeholder.textContent = '暂无记录';
          wrapper.appendChild(placeholder);
        } else {
          const list = document.createElement('ul');
          list.className = 'log-list';
          entries.forEach((entry) => list.appendChild(createLogEntry(entry)));
          wrapper.appendChild(list);
        }

        container.appendChild(wrapper);
      });
    }

    // 创建或获取悬浮窗元素
    let popup = document.getElementById('logPopup');
    if (!popup) {
      popup = document.createElement('div');
      popup.id = 'logPopup';
      popup.className = 'log-popup';
      document.body.appendChild(popup);
    }

    // 修改悬浮窗的点击事件逻辑
    document.addEventListener('click', (e) => {
      const logEntry = e.target.closest('.log-entry');
      const isInsidePopup = popup.contains(e.target);
      const isSlider = e.target.closest('.submodule'); // 检查是否点击了滑块区域

      if (logEntry) {
        // 点击日志条目时显示悬浮窗
        const rect = logEntry.getBoundingClientRect();

        // 创建新的元素而不是克隆，以确保样式不被继承
        const popupContent = document.createElement('div');

        // 复制元数据
        const meta = document.createElement('div');
        meta.className = 'log-meta';
        const originalMeta = logEntry.querySelector('.log-meta');
        originalMeta.childNodes.forEach(node => {
          const clone = node.cloneNode(true);
          meta.appendChild(clone);
        });

        // 创建完整的消息内容
        const message = document.createElement('div');
        message.className = 'log-message';
        message.textContent = logEntry.querySelector('.log-message').textContent;

        // 添加到弹出窗
        popup.innerHTML = '';
        popup.appendChild(meta);
        popup.appendChild(message);

        // 先将悬浮窗添加到DOM以获取其实际尺寸
        popup.style.visibility = 'hidden';
        popup.classList.add('visible');

        // 延迟计算位置，确保能获取正确的尺寸
        requestAnimationFrame(() => {
          // 优先显示在点击位置的上方
          let left = e.clientX - (popup.offsetWidth / 2); // 水平居中对齐
          let top = e.clientY - popup.offsetHeight - 10; // 默认在上方

          // 确保不超出视窗边界
          const maxRight = window.innerWidth - popup.offsetWidth - 10;
          const minLeft = 10;

          // 水平方向调整
          left = Math.min(Math.max(left, minLeft), maxRight);

          // 如果上方空间不够，则显示在下方
          if (top < 10) {
            top = e.clientY + 10;
          }

          popup.style.left = left + 'px';
          popup.style.top = top + 'px';
          popup.style.visibility = 'visible';
        });

        popup.classList.add('visible');
        e.stopPropagation();
      } else if (!isInsidePopup && !isSlider) {
        // 点击其他区域且非滑块时隐藏悬浮窗
        popup.classList.remove('visible');
        popup.style.visibility = 'hidden'; // 确保完全隐藏
        popup.innerHTML = ''; // 清空内容
      }
    });

    // 修改日志条目创建函数
    function createLogEntry(entry) {
      const item = document.createElement('li');
      item.className = `log-entry level-${(entry.level || '').toLowerCase()}`;
      item.style.cursor = 'pointer'; // 添加指针样式表明可点击

      const meta = document.createElement('div');
      meta.className = 'log-meta';

      const time = document.createElement('span');
      time.className = 'log-time';
      time.textContent = entry.timestamp || '';

      const level = document.createElement('span');
      level.className = 'log-level';
      level.textContent = entry.level || '';

      [time, level]
        .filter((node) => node.textContent)
        .forEach((node) => meta.appendChild(node));

      const message = document.createElement('p');
      message.className = 'log-message';
      message.textContent = entry.message || '';

      item.append(meta, message);
      return item;
    }

    function renderAgentModule(tick) {
      const agentKey = currentAgentId === '__all__' ? '__all__' : currentAgentId;
      const agentData = tick.agent?.[agentKey] || tick.agent?.['__all__'] || {};
      agentSubtitle.textContent = `当前展示：${formatAgentLabel(agentKey)}`;
      renderModule(MODULE_CONFIG.agent, agentData);
    }

    function renderOtherModules(tick) {
      renderModule(MODULE_CONFIG.environment, tick.environment || {});
      renderModule(MODULE_CONFIG.action, tick.action || {});
      renderModule(MODULE_CONFIG.system, tick.system || {});
    }

    function renderLogPanel(tick) {
      const allLogs = [];
      
      if (tick.agent) {
        Object.values(tick.agent).forEach(agentData => {
          Object.values(agentData).forEach(logs => {
            if (Array.isArray(logs)) {
              logs.forEach(log => {
                allLogs.push({ ...log, type: 'agent' });
              });
            }
          });
        });
      }
      
      Object.entries(tick.environment || {}).forEach(([key, logs]) => {
        if (Array.isArray(logs)) {
          logs.forEach(log => {
            allLogs.push({ ...log, type: 'environment' });
          });
        }
      });
      
      Object.entries(tick.action || {}).forEach(([key, logs]) => {
        if (Array.isArray(logs)) {
          logs.forEach(log => {
            allLogs.push({ ...log, type: 'action' });
          });
        }
      });
      
      Object.entries(tick.system || {}).forEach(([key, logs]) => {
        if (Array.isArray(logs)) {
          logs.forEach(log => {
            allLogs.push({ ...log, type: 'system' });
          });
        }
      });

      allLogs.sort((a, b) => {
        return (a.timestamp || '').localeCompare(b.timestamp || '');
      });

      logPanelTick.textContent = tick.label;

      logPanel.innerHTML = allLogs.map(log => {
        const timestamp = log.timestamp ? `[${log.timestamp}]` : '';
        const message = log.message || '';
        return `<div class="log-panel-entry type-${log.type || 'default'}">${timestamp}${message}</div>`;
      }).join('');

      logPanel.scrollTop = 0;
    }

    function render() {
      const tick = tickMap.get(currentTickKey);
      if (!tick) {
        return;
      }
      renderSummary(tick);
      renderAgentModule(tick);
      renderOtherModules(tick);
      renderLogPanel(tick);
    }

    // ▼▼▼ 修改开始 (4/5): 切换 Tick 时清空搜索框 ▼▼▼
    function onTickChange(event) {
      currentTickKey = event.target.value;
      agentSearch.value = ''; // 清空搜索框
      updateAgentOptions(currentTickKey, true);
      render();
    }
    // ▲▲▲ 修改结束 (4/5) ▲▲▲

    function onAgentChange(event) {
      currentAgentId = event.target.value;
      render();
    }
    
    // ▼▼▼ 修改开始 (5/5): 为搜索框添加事件监听 ▼▼▼
    function onAgentSearch() {
        updateAgentOptions(currentTickKey, true);
    }
    // ▲▲▲ 修改结束 (5/5) ▲▲▲

    populateTickSelect();
    currentTickKey = findDefaultTickKey();
    if (!currentTickKey) {
      tickSummary.innerHTML = '<div class="placeholder">暂无 Tick 信息。</div>';
      return;
    }
    tickSelect.value = currentTickKey;
    updateAgentOptions(currentTickKey, false);

    tickSelect.addEventListener('change', onTickChange);
    agentSelect.addEventListener('change', onAgentChange);
    // ▼▼▼ 修改开始 (5/5): 为搜索框添加事件监听 ▼▼▼
    agentSearch.addEventListener('input', onAgentSearch);
    // ▲▲▲ 修改结束 (5/5) ▲▲▲

    // 添加一个固定在底部的进度条容器
    const progressBar = document.createElement('div');
    progressBar.id = 'progressBar';
    progressBar.style.position = 'fixed';
    progressBar.style.bottom = '0';
    progressBar.style.left = '0';
    progressBar.style.width = '100%';
    progressBar.style.height = '50px';
    progressBar.style.backgroundColor = '#333';
    progressBar.style.color = '#fff';
    progressBar.style.display = 'flex';
    progressBar.style.alignItems = 'center';
    progressBar.style.justifyContent = 'center';
    progressBar.style.zIndex = '1000';

    document.body.appendChild(progressBar);

    const progressSlider = document.createElement('input');
    progressSlider.type = 'range';
    progressSlider.min = '0';
    progressSlider.max = data.ticks.length - 1;
    progressSlider.value = '0';
    progressSlider.step = '1'; // 设置步长为1
    progressSlider.style.width = '80%';
    progressBar.appendChild(progressSlider);

    const tickLabel = document.createElement('span');
    tickLabel.id = 'tickLabel';
    tickLabel.style.marginRight = '10px';
    tickLabel.textContent = data.ticks[0]?.label || 'N/A';
    progressBar.insertBefore(tickLabel, progressSlider);

    progressSlider.addEventListener('input', (event) => {
      const tickIndex = parseInt(event.target.value, 10);
      const tickKey = data.ticks[tickIndex].key;
      tickSelect.value = tickKey;
      currentTickKey = tickKey;
      tickLabel.textContent = data.ticks[tickIndex]?.label || 'N/A';
      updateAgentOptions(currentTickKey, true);
      render();
    });

    window.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault(); // 防止默认的滚动行为
        
        let newValue = parseInt(progressSlider.value, 10);
        if (event.key === 'ArrowLeft') {
          newValue = Math.max(0, newValue - 1); // 每次只移动一个tick
        } else if (event.key === 'ArrowRight') {
          newValue = Math.min(data.ticks.length - 1, newValue + 1); // 每次只移动一个tick
        }
        
        if (newValue !== parseInt(progressSlider.value, 10)) {
          progressSlider.value = newValue;
          const tickKey = data.ticks[newValue].key;
          tickSelect.value = tickKey;
          currentTickKey = tickKey;
          tickLabel.textContent = data.ticks[newValue]?.label || 'N/A';
          updateAgentOptions(currentTickKey, true);
          render();
        }
      }
    });

    render();
  });
})();