(function () {
  const data = window.LOG_DATA;

  document.addEventListener('DOMContentLoaded', () => {
    const tickSelect = document.getElementById('tickSelect');
    const agentSelect = document.getElementById('agentSelect');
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
        // 限制最小和最大宽度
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
          { key: 'plan', label: 'Plan' },
          { key: 'act', label: 'Act' },
          { key: 'reflect', label: 'Reflect' },
          { key: 'perceive', label: 'Perceive' },
          { key: 'profile', label: 'Profile' },
          { key: 'state', label: 'State' },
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

    function updateAgentOptions(tickKey, preserveSelection = true) {
      const tick = tickMap.get(tickKey);
      if (!tick) {
        return;
      }

      const previous = preserveSelection ? currentAgentId : '__all__';
      agentSelect.innerHTML = '';

      const allOption = document.createElement('option');
      allOption.value = '__all__';
      allOption.textContent = '全部 Agent';
      agentSelect.appendChild(allOption);

      (tick.agent_ids || []).forEach((agentId) => {
        const option = document.createElement('option');
        option.value = agentId;
        option.textContent = agentId;
        agentSelect.appendChild(option);
      });

      if (previous !== '__all__' && (tick.agent_ids || []).includes(previous)) {
        agentSelect.value = previous;
        currentAgentId = previous;
      } else {
        agentSelect.value = '__all__';
        currentAgentId = '__all__';
      }
    }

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

    function renderSummary(tick) {
      tickSummary.innerHTML = '';
      const totalAction = Object.values(tick.action || {}).reduce((sum, arr) => sum + (arr?.length || 0), 0);
      const totalEnvironment = Object.values(tick.environment || {}).reduce((sum, arr) => sum + (arr?.length || 0), 0);

      const items = [
        createSummaryItem('当前 Tick', tick.label),
        createSummaryItem('Run', `#${tick.run}`),
        createSummaryItem('Agent 数量', String((tick.agent_ids || []).length)),
        createSummaryItem('日志总数', String((tick.logs || []).length)),
        createSummaryItem('未分类', String((tick.uncategorized || []).length)),
        createSummaryItem('Environment 事件', String(totalEnvironment)),
        createSummaryItem('Action 事件', String(totalAction)),
      ];

      items.forEach((item) => tickSummary.appendChild(item));
    }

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

    function createLogEntry(entry) {
      const item = document.createElement('li');
      item.className = `log-entry level-${(entry.level || '').toLowerCase()}`;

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
      
      // 收集不同类型的日志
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

      // 按时间戳排序
      allLogs.sort((a, b) => {
        return (a.timestamp || '').localeCompare(b.timestamp || '');
      });

      // 更新标题中的tick显示
      logPanelTick.textContent = tick.label;

      // 渲染到面板，移除多余的空格和换行
      logPanel.innerHTML = allLogs.map(log => {
        const timestamp = log.timestamp ? `[${log.timestamp}]` : '';
        const message = log.message || '';
        return `<div class="log-panel-entry type-${log.type || 'default'}">${timestamp}${message}</div>`;
      }).join('');

      // 滚动到顶部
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

    function onTickChange(event) {
      currentTickKey = event.target.value;
      updateAgentOptions(currentTickKey, true);
      render();
    }

    function onAgentChange(event) {
      currentAgentId = event.target.value;
      render();
    }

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

    // 添加进度条的滑块
    const progressSlider = document.createElement('input');
    progressSlider.type = 'range';
    progressSlider.min = '0';
    progressSlider.max = data.ticks.length - 1;
    progressSlider.value = '0';
    progressSlider.style.width = '80%';
    progressBar.appendChild(progressSlider);

    // 在进度条左侧添加显示当前 tick 名的元素
    const tickLabel = document.createElement('span');
    tickLabel.id = 'tickLabel';
    tickLabel.style.marginRight = '10px';
    tickLabel.textContent = data.ticks[0]?.label || 'N/A';
    progressBar.insertBefore(tickLabel, progressSlider);

    // 监听滑块的拖动事件
    progressSlider.addEventListener('input', (event) => {
      const tickIndex = parseInt(event.target.value, 10);
      const tickKey = data.ticks[tickIndex].key;
      tickSelect.value = tickKey;
      currentTickKey = tickKey;
      tickLabel.textContent = data.ticks[tickIndex]?.label || 'N/A';
      updateAgentOptions(currentTickKey, true);
      render();
    });

    // 监听键盘左右方向键事件
    window.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        let newValue = parseInt(progressSlider.value, 10);
        if (event.key === 'ArrowLeft') {
          newValue = Math.max(0, newValue - 1);
        } else if (event.key === 'ArrowRight') {
          newValue = Math.min(data.ticks.length - 1, newValue + 1);
        }
        progressSlider.value = newValue;
        const tickKey = data.ticks[newValue].key;
        tickSelect.value = tickKey;
        currentTickKey = tickKey;
        tickLabel.textContent = data.ticks[newValue]?.label || 'N/A';
        updateAgentOptions(currentTickKey, true);
        render();
      }
    });

    render();
  });
})();
