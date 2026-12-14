"""Har tool me --help ho — automation ke liye.

Convention: --help par exit 0, aur usage dikhe.
Pehle 27 tool --help par exit 1 dete the — script se capability probe nahi ho sakti thi.
"""
import sys


def wants_help(argv=None):
    a = sys.argv if argv is None else argv
    return "-h" in a or "--help" in a


def show_help(name, usage, extra=""):
    print(f"{name}\n\n  {usage}")
    if extra:
        print(f"\n{extra}")
    sys.exit(0)
