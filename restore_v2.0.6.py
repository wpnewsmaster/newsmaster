#!/usr/bin/env python3
import importlib.util
import os
import sys

spec = importlib.util.spec_from_file_location("restore_v2_0_7", os.path.join(os.path.dirname(__file__), "restore_v2.0.7.py"))
if spec and spec.loader:
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    
if __name__ == "__main__":
    if 'mod' in locals() and hasattr(mod, 'restore'):
        mod.restore()
    else:
        print("[ERROR] Failed to load restore_v2.0.7.py")
        sys.exit(1)



