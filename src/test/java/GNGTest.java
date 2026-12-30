/**::
 * Library gng: Text and Turtle hide the classes of graphics2d
 * { "libraries": ["gng"], "expectedWarnings": [], "expectedOutput": "true\n" }
 */
Turtle turtle = null;
Text text = null;

// gng.Text and gng.Turtle are subclasses of GText and GTurtle
GTurtle gTurtle = turtle;
GText gText = text;
gng.Turtle qualifiedTurtle = turtle;
gng.Text qualifiedText = text;

// the classes of graphics2d are still usable by their qualified names
graphics2d.Turtle standardTurtle = null;
graphics2d.Text standardText = null;

println(MyTurtle.describe(turtle));

class MyTurtle extends Turtle {
    static boolean describe(GTurtle t) {
        return t == null;
    }

    void AktionAusführen() {
        Gehen(10);
        Drehen(90);
    }
}

class MyText extends Text {
    void change() {
        TextSetzen("abc");
        TextVergrößern();
        String s = getText();
    }
}

/**::
 * Without library gng, Text and Turtle are the classes of graphics2d
 * { "expectedOutput": "true\n" }
 */
Turtle turtle = null;
graphics2d.Turtle standardTurtle = turtle;
Text text = null;
graphics2d.Text standardText = text;
println(standardTurtle == null);
