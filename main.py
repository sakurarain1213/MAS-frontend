import subprocess
import webbrowser
from pathlib import Path

'''
覆盖导入simulation.log 并执行main.py即可在浏览器可视化检查日志
'''



# 定义脚本路径和HTML文件路径
SCRIPT_PATH = Path("scripts/parse_log.py")
HTML_PATH = Path("frontend/index.html").resolve()

# 检查脚本是否存在
if not SCRIPT_PATH.exists():
    raise FileNotFoundError(f"脚本未找到: {SCRIPT_PATH}")

# 执行脚本
subprocess.run(["python3", str(SCRIPT_PATH)], check=True)

# 检查HTML文件是否存在
if not HTML_PATH.exists():
    raise FileNotFoundError(f"HTML 文件未找到: {HTML_PATH}")

# 用默认浏览器打开HTML文件
webbrowser.open(f"file://{HTML_PATH}")