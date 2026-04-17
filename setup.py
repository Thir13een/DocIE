"""
DocIE Setup Script
Works on Windows, macOS, and Linux.
Run with: python setup.py
"""

import os
import sys
import subprocess
import platform

# -----------------------------------------------------------------------------
try:
    from colorama import init, Fore, Back, Style
    init(autoreset=True)
except ImportError:
    subprocess.run([sys.executable, "-m", "pip", "install", "colorama", "-q"])
    from colorama import init, Fore, Back, Style
    init(autoreset=True)

R  = Style.RESET_ALL
B  = Style.BRIGHT
D  = Style.DIM
RD = Fore.RED    + B
GR = Fore.GREEN  + B
YL = Fore.YELLOW + B
CY = Fore.CYAN   + B
MG = Fore.MAGENTA+ B
WH = Fore.WHITE  + B

# -----------------------------------------------------------------------------
def getch():
    """Read a single keypress without requiring Enter."""
    if platform.system() == "Windows":
        import msvcrt
        return msvcrt.getch().decode("utf-8", errors="ignore").lower()
    else:
        import tty, termios
        fd = sys.stdin.fileno()
        old = termios.tcgetattr(fd)
        try:
            tty.setraw(fd)
            return sys.stdin.read(1).lower()
        finally:
            termios.tcsetattr(fd, termios.TCSADRAIN, old)

# -----------------------------------------------------------------------------
def clear():
    os.system("cls" if platform.system() == "Windows" else "clear")

def blank():
    print()

def info(msg):
    print(f"  {CY}[INFO]{R}  {msg}")

def success(msg):
    print(f"  {GR}[ OK ]{R}  {msg}")

def warn(msg):
    print(f"  {YL}[WARN]{R}  {msg}")

def error(msg):
    print(f"  {RD}[FAIL]{R}  {msg}")

def detail(msg):
    print(f"  {D}    -> {msg}{R}")

def divider():
    print(f"  {D}------------------------------------------{R}")

def box(lines, color=Fore.WHITE):
    width = 47
    print(f"  {color}{B}+{'-' * width}+{R}")
    for line in lines:
        padded = line.ljust(width - 2)
        print(f"  {color}{B}|{R}  {padded}{color}{B}  |{R}")
    print(f"  {color}{B}+{'-' * width}+{R}")

def step_header(title, subtitle):
    print(f"  {Fore.BLUE}{B}  {title}{R}")
    print(f"  {D}  {subtitle}{R}")
    blank()
    divider()
    blank()

# -----------------------------------------------------------------------------
TOTAL_STEPS = 3

def show_header(current):
    clear()
    print()
    print(f"{MG}{B}  DocIE{R}")
    print(f"  {D}Document Information Extraction setup{R}")

    # Progress dots    dots = ""
    for i in range(1, TOTAL_STEPS + 1):
        if i < current:
            dots += f"{GR} @{R}"
        elif i == current:
            dots += f"{CY} @{R}"
        else:
            dots += f"{D} o{R}"
    print(f"  {dots}   {D}Step {current} of {TOTAL_STEPS}{R}")
    blank()
    print(f"  {CY}==========================================={R}")
    blank()

# -----------------------------------------------------------------------------
def nav_bar(is_first=False):
    blank()
    print(f"  {CY}==========================================={R}")
    if is_first:
        print(f"  {GR}[Enter]{R} Continue        {RD}[Q]{R} Quit")
    else:
        print(f"  {GR}[Enter]{R} Continue   {YL}[B]{R} Go Back   {RD}[Q]{R} Quit")
    print(f"  {CY}==========================================={R}")
    key = getch()
    print()
    if key == "q":
        blank()
        print(f"  {RD}Setup cancelled. Goodbye!{R}")
        blank()
        sys.exit(0)
    if key == "b" and not is_first:
        return False   # go back
    return True        # continue

# -----------------------------------------------------------------------------
def read_env_key():
    env_path = os.path.join(os.path.dirname(__file__), ".env")
    if not os.path.exists(env_path):
        return ""
    with open(env_path, "r") as f:
        for line in f:
            line = line.strip()
            if line.startswith("GROQ_API_KEY="):
                return line.split("=", 1)[1].strip()
    return ""

# -----------------------------------------------------------------------------
def write_env(api_key, ner_backend):
    env_path = os.path.join(os.path.dirname(__file__), ".env")
    with open(env_path, "w") as f:
        f.write(f"GROQ_API_KEY={api_key}\n")
        f.write(f"NER_BACKEND={ner_backend}\n")

# =============================================================================
# STEP 1 - Prerequisites
# =============================================================================
def step1():
    show_header(1)
    step_header("Checking Prerequisites",
                "Making sure Docker is installed and running.")

    # Docker installed?
    info("Looking for Docker...")
    detail("Docker runs both backend (Python) and frontend (Next.js) as containers.")
    detail("It installs all libraries automatically - no Python or Node.js needed locally.")
    blank()

    result = subprocess.run(["docker", "--version"],
                            capture_output=True, text=True)
    if result.returncode != 0:
        error("Docker is not installed.")
        detail("Install Docker Desktop: https://www.docker.com/products/docker-desktop")
        detail("After installing, re-run this script.")
        input(f"\n  Press Enter to exit...")
        sys.exit(1)
    success(f"Docker found  ->  {result.stdout.strip()}")
    blank()

    # Daemon running?
    info("Checking Docker daemon...")
    detail("The daemon is the background engine that builds and starts containers.")
    blank()

    result = subprocess.run(["docker", "info"],
                            capture_output=True, text=True)
    if result.returncode != 0:
        error("Docker daemon is not running.")
        detail("Open Docker Desktop, wait for the whale icon to stop animating.")
        detail("Then re-run this script.")
        input(f"\n  Press Enter to exit...")
        sys.exit(1)
    success("Docker daemon is running")
    blank()

    # Compose available?
    info("Checking Docker Compose...")
    detail("Compose starts all containers together with one command.")
    blank()

    result = subprocess.run(["docker", "compose", "version"],
                            capture_output=True, text=True)
    if result.returncode != 0:
        error("Docker Compose not found.")
        detail("Install Docker Desktop v2.x+ - it bundles Compose automatically.")
        input(f"\n  Press Enter to exit...")
        sys.exit(1)
    success(f"Docker Compose ready  ->  {result.stdout.strip()}")
    blank()
    divider()
    blank()

    # Check existing API key
    info("Checking for existing Groq API key...")
    existing = read_env_key()
    if existing:
        success(f"API key found  ->  {existing[:8]}***hidden***")
        detail("You can keep it or replace it in the next step.")
    else:
        warn("No API key found. You will need one in the next step.")
        detail("Get it free at: https://console.groq.com -> API Keys -> Create new key")
        detail("It looks like: gsk_xxxxxxxxxxxxxxxxxxxx")
    blank()
    warn("If you don't have a Groq API key yet, quit now, get one, then re-run.")

    return nav_bar(is_first=True)

# =============================================================================
# STEP 2 - Groq API Key
# =============================================================================
def step2(state):
    while True:
        show_header(2)
        step_header("Groq API Key",
                    "This key lets DocIE call the LLM for relation extraction.")

        info("What is the Groq API key used for?")
        detail("DocIE sends your document text to Groq's cloud LLM.")
        detail("The model reads the text + named entities, then extracts relations.")
        detail("Example:  Elon Musk  --[founded]-->  Tesla")
        blank()
        info("Where to get it?")
        detail("Sign up free at: https://console.groq.com")
        detail("Go to API Keys -> Create new key.  It starts with 'gsk_...'")
        blank()
        divider()
        blank()

        existing = read_env_key()
        W = 47

        # Show existing key hint if found
        if existing:
            print(f"  {GR}+{'-' * W}+{R}")
            print(f"  {GR}|  Existing key : {existing[:8]}***hidden***{' ' * (W - 28)}|{R}")
            print(f"  {GR}|  Press Enter to keep it, or paste a new one{' ' * (W - 46)}|{R}")
            print(f"  {GR}+{'-' * W}+{R}")
            blank()

        # Input box - cursor lands inside the box on the input line
        print(f"  {WH}+{'-' * W}+{R}")
        print(f"  {WH}|{R}  {'Groq API Key':^{W-2}}{WH}|{R}")
        print(f"  {WH}|{R}  {D}{'Paste your key below and press Enter':<{W-4}}{R}  {WH}|{R}")
        print(f"  {WH}|{R}  {D}{'(starts with gsk_...)  [b]=back  [q]=quit':<{W-4}}{R}  {WH}|{R}")
        print(f"  {WH}+{'=' * W}+{R}")
        try:
            user_input = input(f"  {WH}|{R}  {CY}> {R}").strip()
        except (KeyboardInterrupt, EOFError):
            blank()
            print(f"  {RD}Setup cancelled.{R}")
            sys.exit(0)
        print(f"  {WH}+{'-' * W}+{R}")

        if user_input.lower() == "b":
            return False
        if user_input.lower() == "q":
            blank()
            print(f"  {RD}Setup cancelled.{R}")
            sys.exit(0)

        api_key = user_input if user_input else existing

        blank()
        if not api_key:
            print(f"  {RD}+{'-' * W}+{R}")
            print(f"  {RD}|  No key entered!{' ' * (W - 17)}|{R}")
            print(f"  {RD}|  -> Get one free : https://console.groq.com{' ' * (W - 46)}|{R}")
            print(f"  {RD}|  -> API Keys -> Create new key (gsk_...){' ' * (W - 43)}|{R}")
            print(f"  {RD}+{'-' * W}+{R}")
            blank()
            print(f"  Press {YL}[B]{R} to go back  or  {RD}[Q]{R} to quit")
            key = getch()
            if key == "q":
                sys.exit(0)
            continue

        print(f"  {GR}+{'-' * W}+{R}")
        print(f"  {GR}|  Key accepted!   ({len(api_key)} characters){' ' * (W - 22 - len(str(len(api_key))))}|{R}")
        print(f"  {GR}+{'-' * W}+{R}")

        state["api_key"] = api_key

        fwd = nav_bar()
        if not fwd:
            return False
        return True

# =============================================================================
# STEP 3 - NER Engine Selection
# =============================================================================
NER_OPTIONS = [
    ("spacy",       "spaCy LG",   "Fast & lightweight",   "~560 MB download"),
    ("huggingface", "BERT NER",   "Highest accuracy",     "~1.5 GB download (PyTorch + model)"),
]

def step3(state):
    show_header(3)
    step_header("Select NER Engine",
                "Choose how DocIE identifies named entities in documents.")

    info("What is NER (Named Entity Recognition)?")
    detail("NER finds names, organisations, places, dates etc. in your document.")
    detail("Example:  'Elon Musk founded Tesla in California in 2003'")
    detail("  -> PERSON: Elon Musk  |  ORG: Tesla  |  GPE: California  |  DATE: 2003")
    blank()
    info("You can switch between engines anytime in the UI after setup.")
    blank()
    divider()
    blank()

    for i, (engine_id, label, desc, size) in enumerate(NER_OPTIONS, 1):
        selected = f" {GR}<- selected{R}" if state.get("ner_backend") == engine_id else ""
        print(f"  {CY}{B}  [{i}]  {label}{R}{selected}")
        print(f"       {D}{desc}{R}")
        print(f"       {YL}{size}{R}")
        blank()

    divider()
    blank()

    try:
        choice = input(f"  {WH}Pick an engine [1-2, default=1]: {R}").strip()
    except (KeyboardInterrupt, EOFError):
        sys.exit(0)

    try:
        idx = int(choice) - 1
        if idx < 0 or idx >= len(NER_OPTIONS):
            raise ValueError
        state["ner_backend"] = NER_OPTIONS[idx][0]
    except (ValueError, IndexError):
        state["ner_backend"] = NER_OPTIONS[0][0]

    blank()
    label = next(n[1] for n in NER_OPTIONS if n[0] == state["ner_backend"])
    box([f"NER engine selected  ->  {label}"], color=Fore.GREEN)

    fwd = nav_bar()
    if not fwd:
        return False
    return True

# =============================================================================
# STEP 4 - Review & Launch
# =============================================================================
def step4(state):
    show_header(4)
    step_header("Review & Launch",
                "Check your settings, then launch DocIE.")

    ner_label = "spaCy LG" if state["ner_backend"] == "spacy" else "BERT NER (HuggingFace)"
    box([
        "Your Configuration",
        "",
        f"  API Key     :  {state['api_key'][:8]}********************",
        f"  NER Engine  :  {ner_label}",
    ], color=Fore.CYAN)
    blank()
    divider()
    blank()

    print(f"  {YL}  Backend container  {D}(FastAPI + Python){R}")
    detail("Pulls Python 3.12, installs spaCy, Groq SDK, FastAPI, pypdf")
    if state["ner_backend"] == "huggingface":
        detail("Also installs PyTorch + HuggingFace Transformers  (~1.1 GB)")
        detail("Downloads spaCy LG English model  (~560 MB)")
        detail("BERT NER model downloads on first use  (~400 MB)")
    else:
        detail("Downloads spaCy LG English model  (~560 MB)")
    detail("Starts API server on  http://localhost:8000")
    blank()
    print(f"  {YL}  Frontend container  {D}(Next.js){R}")
    detail("Pulls Node.js 20, installs npm packages")
    detail("Starts UI on  http://localhost:3000")
    blank()
    info("LLM model for relation extraction is selected in the UI at runtime.")
    blank()
    if state["ner_backend"] == "huggingface":
        warn("First build takes 10-20 minutes (PyTorch is large). Later builds are instant.")
    else:
        warn("First build takes 3-5 minutes. Later builds are instant (Docker cache).")
    blank()
    divider()

    write_env(state["api_key"], state["ner_backend"])
    blank()
    success(".env saved  ->  GROQ_API_KEY + NER_BACKEND written")

    fwd = nav_bar()
    if not fwd:
        return False
    return True

# =============================================================================
# STEP 5 - Docker Launch
# =============================================================================
def launch():
    clear()
    blank()
    print(f"  {CY}{B}  Building Docker containers...{R}")
    blank()
    print(f"  {D}  Running: docker compose up --build -d{R}")
    print(f"  {CY}==========================================={R}")
    blank()

    script_dir = os.path.dirname(os.path.abspath(__file__))

    # Build and start in detached mode
    result = subprocess.run(
        ["docker", "compose", "up", "--build", "-d"],
        cwd=script_dir
    )

    if result.returncode != 0:
        blank()
        print(f"  {RD}+-----------------------------------------------+{R}")
        print(f"  {RD}|  Docker Compose failed to start.              |{R}")
        print(f"  {RD}|  Common fixes:                                |{R}")
        print(f"  {RD}|   - Port 3000 or 8000 already in use          |{R}")
        print(f"  {RD}|   - Out of disk space: docker system prune     |{R}")
        print(f"  {RD}|   - Invalid API key: re-run setup.py           |{R}")
        print(f"  {RD}+-----------------------------------------------+{R}")
        blank()
        sys.exit(1)

    # Success box with links
    blank()
    print(f"  {GR}+===============================================+{R}")
    print(f"  {GR}|                                               |{R}")
    print(f"  {GR}|        DocIE is up and running!               |{R}")
    print(f"  {GR}|                                               |{R}")
    print(f"  {GR}+===============================================+{R}")
    blank()
    print(f"  {WH}+-----------------------------------------------+{R}")
    print(f"  {WH}|  Open this in your browser:                   |{R}")
    print(f"  {WH}|                                               |{R}")
    print(f"  {WH}|      {CY}{B}http://localhost:3000{R}{WH}                   |{R}")
    print(f"  {WH}|                                               |{R}")
    print(f"  {WH}+-----------------------------------------------+{R}")
    blank()
    print(f"  {D}  Containers are running in the background.{R}")
    print(f"  {D}  To view logs  :  docker compose logs -f{R}")
    print(f"  {D}  To stop       :  docker compose down{R}")
    blank()

# =============================================================================
# Main
# =============================================================================
def main():
    state = {
        "api_key": "",
        "ner_backend": "spacy",
    }

    current = 1

    while True:
        if current == 1:
            fwd = step1()
            current = 2 if fwd else 1

        elif current == 2:
            fwd = step2(state)
            current = 3 if fwd else 1

        elif current == 3:
            fwd = step3(state)
            current = 4 if fwd else 2

        elif current == 4:
            fwd = step4(state)
            current = 5 if fwd else 3

        elif current == 5:
            launch()
            break

if __name__ == "__main__":
    main()
