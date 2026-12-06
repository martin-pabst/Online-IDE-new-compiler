"""::
Graphics and Games: shapes, star import, Zeichenfenster
"""
from graphics_and_games_klassen import *

r = Rechteck(10, 20, 0, 100, 50, "blau")
k = Kreis(300, 300, 40, 0, "gruen")
d = Dreieck()
t = Text(10, 500, 0, 20, "schwarz")
t.TextSetzen("Hallo")
assert d.breite == 100
zf = Zeichenfenster()
assert zf is Zeichenfenster()
assert zf.FENSTERBREITE == 800 and zf.FENSTERHOEHE == 600
assert len(zf.figurenliste) == 4
zf.FensterNeuZeichnen()
assert tuple(zf.fenster.get_at((50, 40)))[:3] == (0, 0, 255)
assert tuple(zf.fenster.get_at((300, 300)))[:3] == (0, 255, 0)
assert tuple(zf.fenster.get_at((700, 100)))[:3] == (230, 230, 230)
r.SichtbarkeitSetzen(False)
zf.FensterNeuZeichnen()
assert tuple(zf.fenster.get_at((50, 40)))[:3] == (230, 230, 230)
r.SichtbarkeitSetzen(True)
r.FarbeSetzen((10, 20, 30))
r.Verschieben(100, 0)
zf.FensterNeuZeichnen()
assert tuple(zf.fenster.get_at((150, 40)))[:3] == (10, 20, 30)
assert tuple(zf.fenster.get_at((50, 40)))[:3] == (230, 230, 230)
t.TextGroesseSetzen(20)
t.TextVerkleinern()
assert t.textgroesse == 18
k.Entfernen()
assert len(zf.figurenliste) == 3
invisible = Rechteck(600, 10, 0, 50, 50, "rot", False)
zf.FensterNeuZeichnen()
assert tuple(zf.fenster.get_at((620, 30)))[:3] == (230, 230, 230)

"""::
Graphics and Games: intern.zeichenfenster
"""
from graphics_and_games_klassen import Figur
from intern.zeichenfenster import Zeichenfenster
import graphics_and_games_klassen
import intern.zeichenfenster

assert intern.zeichenfenster.Zeichenfenster is graphics_and_games_klassen.Zeichenfenster
f = Figur()
Zeichenfenster().Starten()
assert Zeichenfenster().nichtGestoppt
Zeichenfenster().Pausieren()
assert not Zeichenfenster().nichtGestoppt
Zeichenfenster().Darstellen()

"""::
Graphics and Games: Figur, collisions
"""
from graphics_and_games_klassen import *

hindernis = Rechteck(200, 0, 0, 20, 600, "braun")
f = Figur(100, 300)
f.FigurteilFestlegenRechteck(-50, -50, 100, 100, "orange")
assert f.symbol.EnthaeltFarbe("orange") and not f.symbol.EnthaeltFarbe("gelb")
assert not f.BeruehrtFarbe("braun") and not f.Beruehrt()
schritte = 0
while not f.BeruehrtFarbe("braun"):
    f.Gehen(5)
    schritte += 1
# the figure (40 x 40, center x) touches the wall (x >= 200) when x + 19 >= 200
assert schritte == 17, schritte
assert f.Beruehrt() and f.BeruehrtObjekt(hindernis)
f.ZumStartpunktGehen()
assert (f.XPositionGeben(), f.YPositionGeben()) == (100, 300)
f.Drehen(90)
assert f.WinkelGeben() == 90
f.Gehen(10)
assert (f.XPositionGeben(), f.YPositionGeben()) == (100, 290)
f.EigeneFigurLoeschen()
assert f.symbol.EnthaeltFarbe("gelb")
f.GroesseSetzen(80)
assert f.symbol.image.get_width() == 80

"""::
Graphics and Games: Turtle
"""
from graphics_and_games_klassen import *

t = Turtle(100, 100)
for i in range(4):
    t.Gehen(100)
    t.Drehen(90)
zf = Zeichenfenster()
zf.FensterNeuZeichnen()
# the square's bottom edge (y = 100 is the start, the turtle turns left: up)
assert tuple(zf.fenster.get_at((150, 100)))[:3] == (0, 0, 0)
assert tuple(zf.fenster.get_at((150, 50)))[:3] == (230, 230, 230)
assert (t.XPositionGeben(), t.YPositionGeben(), t.WinkelGeben()) == (100, 100, 0)

wand = Rechteck(400, 0, 0, 20, 600, "rot")
t.StiftHeben()
t.PositionSetzen(300, 300)
n = 0
while not t.BeruehrtFarbe("rot"):
    t.Gehen(1)
    n += 1
assert 95 <= n <= 105, n

"""::
Graphics and Games: clock during time.sleep
"""
from graphics_and_games_klassen import *
import time


class Zaehler(Ereignisbehandlung):
    def __init__(self):
        super().__init__()
        self.takte = 0

    def AktionAusfuehren(self):
        self.takte += 1


z = Zaehler()
time.sleep(0.3)
assert z.takte == 0     # the clock hasn't been started
z.TaktdauerSetzen(20)
z.Starten()
time.sleep(0.5)
assert 15 <= z.takte <= 27, z.takte
z.Anhalten()
n = z.takte
time.sleep(0.2)
assert z.takte == n
# otherwise the program would keep running (z can still react to the clock)
Zeichenfenster().BeobachterEntfernen(z)


"""::
Graphics and Games: the program keeps running while there are actors
{"expectedOutput": "Ende\n"}
"""
from graphics_and_games_klassen import *


class Laeufer(Figur):
    def __init__(self):
        super().__init__(50, 50)
        self.schritte = 0

    def AktionAusfuehren(self):
        self.Gehen(10)
        self.schritte += 1
        if self.schritte == 5:
            print("Ende")
            self.Entfernen()


Laeufer()
e = Ereignisbehandlung()        # doesn't override anything: no actor
e.TaktdauerSetzen(10)
e.Starten()

"""::
Graphics and Games: textbook template 4_3_A00 (Maehroboter)
"""

from graphics_and_games_klassen import  Rechteck, Figur
from intern.zeichenfenster import Zeichenfenster

class ZaunOst(Rechteck):
    """
    Der Zaun als Hindernis.
    """
    
    def __init__(self):
        """
        Platziert den Zaun
        """    
        super().__init__()
        self.FarbeSetzen("braun")
        self.PositionSetzen(590, 0)
        self.GroesseSetzen(10, 500)
        
class ZaunNord(Rechteck):
    
    def __init__(self):
        super().__init__()
        self.FarbeSetzen("braun")
        self.PositionSetzen(0, 0)
        self.GroesseSetzen(600, 10)
        
class ZaunWest(Rechteck):
    
    def __init__(self):
        """
        Platziert den Zaun
        """   
        super().__init__()
        self.FarbeSetzen("braun")
        self.PositionSetzen(0, 0)
        self.GroesseSetzen(10, 500)
        
class ZaunSüd(Rechteck):
    
    def __init__(self):
        """
        Platziert den Zaun
        """   
        super().__init__()
        self.FarbeSetzen("braun")
        self.PositionSetzen(0, 490)
        self.GroesseSetzen(600, 10)
        
class Rasen(Rechteck):
    
    def __init__(self):
        """
        Plaziert den Rasen.
        """    
        super().__init__()
        self.FarbeSetzen("grün")
        self.PositionSetzen(0, 10)
        self.GroesseSetzen(600, 490)
        
class Mähroboter(Figur):
    
    def __init__(self):
        """
        Der Konstruktor erzeugt die Form, den Zaun und die Rasenfläche
        """    
        super().__init__()
        self.FigurteilFestlegenRechteck(-50, -40, 20, 10, "schwarz")
        self.FigurteilFestlegenRechteck(-50, 30, 20, 10, "schwarz")
        self.FigurteilFestlegenRechteck(30, -40, 20, 10, "schwarz")
        self.FigurteilFestlegenRechteck(30, 30, 20, 10, "schwarz")
        self.FigurteilFestlegenEllipse(-50, -40, 100, 80, "cyan")
        self.FigurteilFestlegenDreieck(5, -10, 45, 0, 5, 10, "rot")
        self.PositionSetzen(300, 400)
        self.Drehen(90)
        self.batteriestand = 200
        Rasen()
        ZaunNord()
        ZaunWest()
        ZaunOst()
        ZaunSüd()
        self.GanzNachVornBringen()
        
    def BisZaunMähen(self):
        """
        Mäht so lange, so lange kein Hindernis kommt.
        """  
        while not self.BeruehrtFarbe("braun"):  
            self.FahrenUndMähen()
            
    def Mähen(self):
        """
        Mäht so lange, so lange kein Hindernis kommt.
        """    
        if self.BatteriestandGeben()>10:  
            self.BisZaunMähen()
            self.Drehen(80)
            print(self.WinkelGeben())
            self.Gehen(10)
            
    def FahrenUndMähen(self):
        """
        Simulation des Mähvorgangs.
        """    
        self.Gehen(5)
        self.MähspurDarstellen()
        self.FensterNeuZeichnen()
        self. BatteriestandUm1Reduzieren()
        print("Batteriestand " , self.BatteriestandGeben())
        
    def BatteriestandGeben(self):
        return self.batteriestand
    
    def BatteriestandUm1Reduzieren(self):
        """
        Erhöht den Batteriestand um 1.
        """    
        self.batteriestand = self.batteriestand - 1
        
    def MähspurDarstellen(self):
        """
        Im Anzeigefenster eine Mähspur darstellen.
        """   
        r = Rechteck()
        r.FarbeSetzen("hellgrün")
        if self.WinkelGeben()>45 and self.WinkelGeben()<=135:
            r.GroesseSetzen(20, 5)
            r.PositionSetzen(self.XPositionGeben()-10, self.YPositionGeben()+25)
        elif self.WinkelGeben()>135 and self.WinkelGeben()<= 225:
            r.GroesseSetzen(5, 20)
            r.PositionSetzen(self.XPositionGeben()-25, self.YPositionGeben()-10)
        if self.WinkelGeben()>225 and self.WinkelGeben()<=315:
            r.GroesseSetzen(20, 5)
            r.PositionSetzen(self.XPositionGeben()-10, self.YPositionGeben()-35)
        if self.WinkelGeben()>315 or self.WinkelGeben()<=45:
            r.GroesseSetzen(5, 20)
            r.PositionSetzen(self.XPositionGeben()+25, self.YPositionGeben()-10)
        self.GanzNachVornBringen()
        
    def Drehen(self, grad):
        """
        Drehen und den Drehwinkel im INtervall [0360[ halten.
        """    
        super().Drehen(grad)
        if self.WinkelGeben()>=360:
            self.WinkelSetzen(self.WinkelGeben()-360)
        elif self.WinkelGeben()<0:
            self.WinkelSetzen(self.WinkelGeben()+360)
            
    def AktionAusfuehren(self):
        robo.Mähen()
        
robo = Mähroboter()    


# --- test
import time
Zeichenfenster().TaktdauerSetzen(20)
Zeichenfenster().Starten()
time.sleep(0.5)
assert robo.BatteriestandGeben() < 200
assert Zeichenfenster().nichtGestoppt
Zeichenfenster().BeobachterEntfernen(robo)

"""::
Graphics and Games: textbook template 4_7_A10 (Blumenwelt)
"""

from graphics_and_games_klassen import Figur, Text, Rechteck
from intern.zeichenfenster import Zeichenfenster

class Zelle(Rechteck):
    """
    Der Zaun als Hindernis.
    """
    
    def __init__(self, xLinksOben, yLinksOben, farbeNeu):
        """
        Platziert eine Zelle
        """    
        super().__init__()
        self.PositionSetzen(xLinksOben, yLinksOben)
        self.GroesseSetzen(46, 46)
        self.FarbeSetzen(farbeNeu)
        
class Blume(Figur):
    """
    Blume, die darauf wartet, gesammelt zu werden.
    """
    
    def __init__(self, xNeu = 4, yNeu = 2):
       """
       Der Konstruktor2 erzeugt eine Blume in einem Spielfeld mit 10x10 Zellen.
       --Parameter xNeu  x-Position der Blume
       --Parameter yNeu  y-Position der Blume
       """    
       super().__init__()
       self.FigurteilFestlegenEllipse(0, 0, 25, 25, "gelb")
       self.FigurteilFestlegenEllipse(0, -20, 20, 20, "weiss")
       self.FigurteilFestlegenEllipse(20, -10, 20, 20, "weiss")
       self.FigurteilFestlegenEllipse(20, 10, 20, 20, "weiss")
       self.FigurteilFestlegenEllipse(0, 20, 20, 20, "weiss")
       self.FigurteilFestlegenEllipse(-20, -10, 20, 20, "weiss")
       self.FigurteilFestlegenEllipse(-20, 10, 20, 20, "weiss")
       self.GanzNachVornBringen()
       if(xNeu<10 and xNeu>=0 and yNeu<10 and yNeu>=0):
             self.PositionSetzen(xNeu*50 +25, yNeu*50 +25)
             
    def GepfluecktWerden(self):
        """
        Die Blume verschwindet, wenn sie gepflückt wurde.
        """
        if self.BeruehrtFarbe("orange"):
            self.Entfernen()
            
    def AktionAusfuehren(self):
        self.GepfluecktWerden()
        
class Fliegenpilz(Figur):
    """
    Fliegenpilz, der darauf wartet, gesammelt zu werden.
    """
    
    def __init__(self, xneu = 6, yneu = 2):
        """
        Dieser Konstruktor erzeugt einen Fliegenpilz an einer bestimmten Position. 
        """
        super().__init__()
        self.FigurteilFestlegenRechteck(-10, 10, 20, 40, "weiss")
        self.FigurteilFestlegenEllipse(-45, -10, 90, 30, "rot")   
        self.PositionSetzen(xneu*50 +25, yneu*50 +25)
        self.GanzNachVornBringen()
        
    def GepflücktWerden(self):
        """
        Der Fliegenpilz verschwindet, wenn er berührt wurde.
        """
        if self.BeruehrtFarbe("orange"):
            self.Entfernen()
            
    def AktionAusfuehren(self):
        """
        Aktion zur Überprüfung des Gepflücktwerdens
        """
        self.GepflücktWerden()
        
class Florian(Figur):
    """
    Die Spielfigur der Blumenwelt.
    Attribute:
    -- gesammelteBlumen Blumen, die gesammelt wurden
    -- schritte Anzahl der Schritte, die Florian geht
    """
    
    def __init__(self):
        """
        Legt die Form und die Startposition fest.
        """    
        super().__init__()
        self.FigurteilFestlegenRechteck(-20, -15, 40, 60, "orange")
        self.FigurteilFestlegenEllipse(-10, -50, 20, 30, "orange")
        self.FigurteilFestlegenDreieck(0, 0, 0, 30, 18, 15, "gelb")
        self.PositionSetzen(75, 125)
        self.GanzNachVornBringen()
        self.gesammelteBlumen = 0
        self.schritte = 0
        
    def Gehen(self):
        """
        Florian geht einen Schritt in Blickrichtung.
        """
        
        if self.WinkelGeben()==0:      
            self.NachOstenGehen()     
        elif self.WinkelGeben()==90:          
            self.NachNordenGehen()         
        elif self.WinkelGeben()==180:
            self.NachWestenGehen()
        elif self.WinkelGeben()==270:
            self.NachSuedenGehen()
        self.schritte = self.schritte + 1
        
    def NachOstenGehen(self):
        """
        Lässt Florian eine Zelle nach Osten gehen.
        """    
        if self.XPositionGeben()<450:       
            self.PositionSetzen(self.XPositionGeben()+50, self.YPositionGeben())
            
    def NachWestenGehen(self):
        """
        Lässt Florian eine Zelle nach Westen gehen.
        """    
        if self.XPositionGeben()>50:
            self.PositionSetzen(self.XPositionGeben()-50, self.YPositionGeben())
            
    def NachSuedenGehen(self):
        """
        Lässt Florian eine Zelle nach Süden gehen.
        """  
        if self.YPositionGeben()<450:
            self.PositionSetzen(self.XPositionGeben(), self.YPositionGeben()+50)
            
    def NachNordenGehen(self):
        """
        Lässt Florian eine Zelle nach Norden gehen.
        """
        if self.YPositionGeben()>50:
            self.PositionSetzen(self.XPositionGeben(), self.YPositionGeben()-50)
            
    def LinksDrehen(self):
        """
        Dreht sich um 90 Grad nach links
        Tipp: Teste vorab (an einem Objekt der Klasse Florian) 
        die Methoden Drehen, WinkelGeben, WinkelSetzen der Oberklasse
        """    
        if self.WinkelGeben()==0:
            self.WinkelSetzen(90)      
        elif self.WinkelGeben()==90:          
            self.WinkelSetzen(180)         
        elif self.WinkelGeben()==180:               
            self.WinkelSetzen(270)            
        elif self.WinkelGeben()==270:              
            self.WinkelSetzen(0)
            
    def RechtsDrehen(self):
        """
        Dreht sich um 90 Grad nach rechts
        Tipp: Teste vorab (an einem Objekt der Klasse Florian) 
        die Methoden Drehen, WinkelGeben, WinkelSetzen der Oberklasse
        """    
        if self.WinkelGeben()==0:   
            self.WinkelSetzen(270)    
        elif self.WinkelGeben()==90: 
            self.WinkelSetzen(0)        
        elif self.WinkelGeben()==180:       
            self.WinkelSetzen(90)   
        elif self.WinkelGeben()==270:           
            self.WinkelSetzen(180)
            
    def Pfluecken(self):
        """
        Pflückt eine Blume, falls auf der Zelle vorhanden.
        """
        if self.BeruehrtFarbe("gelb"):
            self.gesammelteBlumen = self.gesammelteBlumen+1
            
    def TasteGedrueckt(self, taste):
        """
        Steuerung der Figur: Links-/Rechtsdrehen über Cursortasten.
        """
        if taste == "right":       
            self.RechtsDrehen()   
        elif taste == "left":          
            self.LinksDrehen()
            
    def AktionAusfuehren(self):
        """
        Ständige Bewegung, außer Florian ist an der Grenze seiner Welt.
        """    
        self.Gehen()
        self.Pfluecken()
        print("Schritte " + str(self.schritte) + " Blumen " + str(self.gesammelteBlumen))
        if self.gesammelteBlumen == 10:
            Zeichenfenster().Pausieren()
            
class Blumenwelt:
    """
    Legt die Blumenwelt an und die nicht beweglichen Objekte. 
    """
    
    def __init__(self):
        """
        Baut das Szenario auf.
        """    
        #Diesen Abschnitt ignorieren, es werden die 10x10 Zellen der Welt erzeugt und positioniert
        for zellenNummerX in range(0, 10):
            for zellenNummerY in range(0, 10):
                Zelle(50*zellenNummerX+2, 50*zellenNummerY+2, "grün")
        #Abschnittsende
        Florian()
        nummer = 2 # Nummer ist ein Platzhalter für eine Zahl. Startwert 2 für die Nummer
        while (nummer < 6):
            Blume(nummer, 3)
            nummer = nummer +1 # die Nummer wird um eins erhöht
        Blume(1, 2)
        Blume(7, 4)
        Blume(7, 6)
        Blume(9, 7)
        Blume(3, 8)
        Blume(8, 9)
        
Blumenwelt()


# --- test
import time
zf = Zeichenfenster()
florian = [b for b in zf.beobachter if type(b).__name__ == "Florian"][0]
zf.TaktdauerSetzen(10)
zf.Starten()
time.sleep(0.3)
assert florian.schritte > 5 and florian.XPositionGeben() == 475
# like in the original, collision tests in a tick see the positions of the last frame: Florian picks the flower on
# his start cell (there are no others in his row), which is needed to collect all 10 flowers
assert len([b for b in zf.beobachter if type(b).__name__ == "Blume"]) == 9
assert florian.gesammelteBlumen == 1
zf.beobachter.clear()
