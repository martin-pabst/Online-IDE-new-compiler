import org.openpatch.scratch.*;

/** Mouse releases, drag mode, mouse buttons, clicks with their button, typed characters, the clipboard, screenshots and world pens (7.3). */
public class InputProbe {
  static Stage stage;

  static String at(int x, int y) {
    Color c = Pixels.of(stage).getColor(x, y);
    return (int) c.getRed() + "," + (int) c.getGreen() + "," + (int) c.getBlue();
  }

  /** Frame 0, in main: world pens and the clipboard. */
  public static void run(Window window) {
    // pens in the world, on an area of 200 x 200 around (0, 0)
    stage.usePensInWorld(200, 200);
    Pen pen = new Pen();
    stage.add(pen);
    pen.setColor(new Color(255, 0, 0));
    pen.setSize(20);
    pen.setPosition(-200, -150);
    pen.down();
    pen.setPosition(200, -150);
    pen.up();
    pen.setPosition(-200, 0);
    pen.down();
    pen.setPosition(200, 0);
    pen.up();
    println("inside=" + at(240 + 90, 180));
    println("outside=" + at(240 + 120, 180));
    println("outsideBelow=" + at(240, 180 + 150));
    stage.setClipboard("SEED-42");
    println("clip=" + stage.getClipboard() + "," + window.getClipboard());
    stage.add(new Card());
    stage.add(new Lamp());
    println("INPUT_READY");
  }
}

class Card extends Sprite {
  Card() {
    super("card", "slimeGreen");
    this.setDraggable(true);
  }

  public void whenClicked() { println("clicked"); }
  public void whenReleased() { println("released"); }
  public void whenDropped() { println("dropped=" + Math.round(this.getX()) + "," + Math.round(this.getY()) + " draggable=" + this.isDraggable()); }
}

/** Overrides the button overloads of whenClicked and whenReleased (7.4). */
class Lamp extends Sprite {
  Lamp() {
    super("lamp", "slimeBlue");
    this.setPosition(-150, -80);
  }

  public void whenClicked(MouseCode button) {
    println("lampClicked=" + button);
    this.setBrightnessEffect(-100); // a black silhouette, the outline kept
  }

  public void whenReleased(MouseCode button) {
    println("lampReleased=" + button + " dark=" + InputProbe.at(240 - 150, 180 + 95) + " beside=" + InputProbe.at(240 - 150 + 60, 180 + 95));
  }
}

class InputStage extends Stage {
  boolean asked;
  boolean rightSeen;

  public void whenMouseReleased(MouseCode button) {
    println("stageReleased=" + button + " at " + Math.round(this.getMouseX()) + "," + Math.round(this.getMouseY()));
  }

  public void whenCharacterTyped(String character) {
    println("typed=" + character);
    if (character.equals("!")) {
      this.asked = true;
      this.ask("Code?");
    } else if (character.equals("s")) {
      this.saveScreenshot("shots/stage.png", () -> println("SHOT_DONE"));
    }
  }

  public void run() {
    if (!this.rightSeen && this.isMouseDown(MouseCode.RIGHT)) {
      this.rightSeen = true;
      println("rightDown left=" + this.isMouseDown(MouseCode.LEFT) + " any=" + this.isMouseDown());
    }
    if (this.asked && !this.isAsking()) {
      this.asked = false;
      println("answer=" + this.getAnswer() + " clip=" + this.getClipboard());
    }
  }
}
