import jQuery from "jquery";
import "/assets/css/guibutton.css";

type Listener = () => void;

export class GUIButton {

    $html: JQuery<HTMLDivElement>;
    isActive: boolean = true;
    listeners: Listener[] = [];

    constructor(private _caption: string, public $parent: JQuery<HTMLElement>, backgroundColor: string = "#3059a9",
        onClick?: () => void
    ){
        this.$html = jQuery(`<div class='joe_guiButton active'>${_caption}</div>`);
        this.$parent?.append(this.$html);
        this.$html.on('pointerdown', (e) => {
            e.stopPropagation();
            if(this.isActive){
                this.listeners.forEach(li => li())
            }
        })
        this.$html.css('background-color', backgroundColor);
        if(onClick != null) this.onClick(onClick);
    }

    /**
     * Button which shows only an icon (css class from icons.css, e.g. "img_clear"): no caption, no border, no
     * background
     */
    static iconButton(iconClass: string, title: string, $parent: JQuery<HTMLElement> | undefined, onClick?: () => void): GUIButton {
        let button = new GUIButton("", $parent, "transparent", onClick);
        button.$html.addClass(["joe_guiButton_icon", iconClass]);
        button.$html.attr("title", title);
        return button;
    }

    show(visible: boolean = true){
        this.$html.css("display", visible ? "" : "none");
    }

    onClick(listener: () => void){
        this.listeners.push(listener);
    }


    get caption(){
        return this._caption;
    }

    set caption(caption: string){
        this._caption = caption;
        this.$html.text(caption);
    }

    setActive(active: boolean){
        this.isActive = active;
        this.$html.toggleClass('active', active);
    }




}