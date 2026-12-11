import org.openpatch.scratch.*;

/** Erasing pens, Pixels.save and the upright rotation style in the browser (7.3). */
public class PenEraserProbe {
  static Stage stage;
  static Pen pen;
  static Sprite slime, arrow;

  static String at(int x, int y) {
    Color c = Pixels.of(stage).getColor(x, y);
    return (int) c.getRed() + "," + (int) c.getGreen() + "," + (int) c.getBlue();
  }

  /** Frame 0, in main: pens only. Costumes arrive a frame later, so sprites wait for the stage's run(). */
  public static void run() {
    pen = new Pen();
    stage.add(pen);
    // a red line, wiped through the middle
    pen.setColor(new Color(255, 0, 0));
    pen.setSize(40);
    pen.setPosition(-100, 0);
    pen.down();
    pen.setPosition(100, 0);
    pen.up();
    pen.setErasing(true);
    println("erasing=" + pen.isErasing());
    pen.setSize(20);
    pen.setPosition(0, -50);
    pen.down();
    pen.setPosition(0, 50);
    pen.up();
    println("wiped=" + at(240, 180));
    println("beside=" + at(290, 180));
    // paint drawn after the eraser covers the wiped place again
    pen.setErasing(false);
    pen.setColor(new Color(0, 0, 255));
    pen.setSize(10);
    pen.setPosition(-20, 0);
    pen.down();
    pen.setPosition(20, 0);
    pen.up();
    println("repainted=" + at(240, 180));
    // half an eraser leaves half the paint
    pen.setErasing(true);
    pen.setTransparency(50);
    pen.setSize(20);
    pen.setPosition(-60, -50);
    pen.down();
    pen.setPosition(-60, 50);
    pen.up();
    println("half=" + at(180, 180));
    slime = new Sprite("slime", "slimeGreen");
    stage.add(slime);
    slime.setPosition(150, 100);
  }

  /** A few frames later: stamps and Pixels.save. */
  public static void stamps() {
    // a stamp on the layer is erased too (the slime's body is below its centre)
    slime.stamp();
    slime.hide();
    println("stamp=" + (at(390, 95).equals("255,255,255") ? "missing" : "there"));
    pen.setTransparency(0);
    pen.setSize(120);
    pen.setPosition(150, 100);
    pen.down();
    pen.up();
    println("stampErased=" + at(390, 95));
    stage.eraseAll();
    println("eraseAll=" + at(290, 180));

    // Pixels.save: the top half red, read back under its path
    pen.setErasing(false);
    pen.setColor(new Color(255, 0, 0));
    pen.setSize(180);
    pen.setPosition(-240, 90);
    pen.down();
    pen.setPosition(240, 90);
    pen.up();
    Pixels.of(stage).save("pictures/half.png");
    Pixels back = Pixels.of("pictures/half.png");
    println("saved=" + back.getWidth() + "x" + back.getHeight());
    stage.eraseAll();
    // the saved picture as a costume
    arrow = new Sprite("half", "pictures/half.png");
    stage.add(arrow);
    arrow.setSize(50);
    arrow.setPosition(0, 0);
  }

  /** Once the costume is worn: pointing left, upright keeps its red top up. */
  public static void rotation() {
    arrow.setDirection(270);
    arrow.setRotationStyle(RotationStyle.ALL_AROUND_UPRIGHT);
    println("upright=" + arrow.getRotationStyle() + " top=" + at(240, 150) + " bottom=" + at(240, 210));
    arrow.setRotationStyle(RotationStyle.ALL_AROUND);
    println("allAround top=" + at(240, 150) + " bottom=" + at(240, 210));
    println("PEN_DONE");
  }
}

class PenEraserStage extends Stage {
  int frames = 0;
  public void run() {
    frames++;
    if (frames == 3) PenEraserProbe.stamps();
    if (frames == 6) PenEraserProbe.rotation();
  }
}
