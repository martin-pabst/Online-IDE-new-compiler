"""matplotlib in the Online-IDE: diagrams are shown as png images in the output area.

There's no window in a web worker, so matplotlib draws with backend "Agg" into memory. plt.show() sends each
open diagram to the IDE; diagrams still open at the end of the program (plt.show() forgotten) are shown by
flush().
"""
import io

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

import ide_ctl  # noqa: E402


def show(*args, **kwargs) -> None:
    for number in plt.get_fignums():
        buffer = io.BytesIO()
        plt.figure(number).savefig(buffer, format="png", dpi=100, bbox_inches="tight")
        ide_ctl.showImage(buffer.getvalue())
    plt.close("all")


plt.show = show


def flush() -> None:
    """At the end of the program: show diagrams that haven't been shown yet."""
    if plt.get_fignums():
        show()
