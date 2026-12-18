import org.openpatch.scratch.*;
import org.openpatch.scratch.ui.*;

/** Named pen canvases, snapshots, costumes from pixels, text metrics, groups, text fields (7.4). */
public class FeaturesProbe {
  static Stage stage;
  static Pen paint, ink;
  static Group group;
  static Sprite member;

  static String at(int x, int y) {
    Color c = Pixels.of(stage).getColor(x, y);
    return (int) c.getRed() + "," + (int) c.getGreen() + "," + (int) c.getBlue();
  }

  static String argb(Pixels pixels, int x, int y) {
    int c = pixels.getArgb(x, y);
    return ((c >>> 24) & 255) + ":" + ((c >> 16) & 255) + "," + ((c >> 8) & 255) + "," + (c & 255);
  }

  static void line(Pen pen, double x1, double x2) {
    pen.setPosition(x1, 0);
    pen.down();
    pen.setPosition(x2, 0);
    pen.up();
  }

  public static void run() {
    paint = new Pen();
    paint.setColor(new Color(255, 0, 0));
    paint.setSize(40);
    stage.add(paint);
    ink = new Pen();
    ink.setCanvas("ink");
    ink.setColor(new Color(0, 0, 0));
    ink.setSize(20);
    stage.add(ink);
    println("canvas=" + ink.getCanvas());
    line(paint, -100, 100);
    line(ink, 40, 60);
    // paint drawn later still lies below the ink: its canvas came first
    line(paint, 30, 70);
    println("inkOverPaint=" + at(290, 180));

    Pixels inkOnly = Snapshot.of(stage).area(0, -50, 100, 100).onlyCanvas("ink").take();
    println("snapshotSize=" + inkOnly.getWidth() + "x" + inkOnly.getHeight());
    println("inkOnly=" + argb(inkOnly, 50, 50));
    println("inkOnlyBeside=" + argb(inkOnly, 10, 50));
    Pixels withoutInk = Snapshot.of(stage).withoutCanvas("ink").take();
    println("withoutInk=" + argb(withoutInk, 290, 180));
    println("withoutInkEmpty=" + argb(withoutInk, 240, 300));
    Pixels clear = Snapshot.of(stage).withoutBackdrop().take();
    println("transparent=" + argb(clear, 240, 300));

    stage.eraseCanvas("ink");
    println("inkErased=" + at(290, 180));

    // the paint becomes a costume, and the drawing goes
    Pixels red = Snapshot.of(stage).area(-120, -20, 40, 40).withoutBackdrop().take();
    stage.eraseAll();
    println("eraseAll=" + at(290, 180));
    Sprite copy = new Sprite();
    copy.addCostume("copy", red);
    stage.add(copy);
    copy.setPosition(-150, 100);
    println("copy=" + at(90, 80));

    Text words = new Text("one two three four five six", 0, -60, 90);
    words.setStyle(TextStyle.BOX);
    stage.add(words);
    TextMetrics m = words.measure();
    TextMetrics one = words.measure("one");
    println("measure lines>1=" + (m.lineCount() > 1) + " boxFits=" + (m.boxWidth() <= 90.01)
        + " padding=" + m.padding() + " shorter=" + (one.width() < m.width()) + " fits=" + one.fitsIn(90, 40));

    group = new Group(0, 0);
    member = new Sprite("slime", "slimeGreen");
    group.add(member, 150, -100);
    stage.add(group);
    group.changePosition(10, 0);
    println("group member=" + member.getX() + "," + member.getY() + " onStage=" + (member.getStage() == stage));

    stage.add(new NameField());
    Slider volume = new Volume();
    volume.setPosition(0, 120);
    stage.add(volume);
    println("FEATURES_READY");
  }

  /** Once the slime's costume is worn. */
  public static void later() {
    println("group contains=" + group.contains(160, -115) + " far=" + group.contains(-200, 150));
    group.hide();
    println("group hidden=" + member.isVisible());
    stage.remove(group);
    println("group removed=" + (member.getStage() == null));
  }
}

class NameField extends TextField {
  NameField() {
    super("Name");
    this.setPosition(0, -140);
  }
  public void whenChanged(String text) { println("changed=" + text); }
  public void whenSubmitted(String text) { println("submitted=" + text + " editing=" + this.isEditing()); }
}

class Volume extends Slider {
  Volume() { super("Volume", 0, 100, 0); }
  public void whenChangeFinished(double value) { println("finished=" + (value > 0)); }
}

class FeaturesStage extends Stage {
  int frames = 0;
  public void run() {
    frames++;
    if (frames == 10) FeaturesProbe.later();
  }
}
