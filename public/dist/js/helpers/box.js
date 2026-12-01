
function BoxStart(){
    $(".box").hide();

    $(".button-close").bind("click", function () {
        BoxHide()
    });

    $(".button-open").bind("click", function () {
        BoxShow()
    });
}

function BoxShow(){
    $('.overlay').show()
    $(".box").show(300);        
    if ($(this).attr("class") == "button-open"){
        $(".button-open").hide();
    }
}

function BoxHide(){
    $(".box").hide(300);

    if ($(this).attr("class") == "button-close"){
        $(".button-open").show();
    }
}

function ConverteData(data){
    if(!!data) {
        let strct = data.split('-')
        return strct[2]+'/'+strct[1]+'/'+strct[0]
    } else {
        return '';
    }
}

export { BoxShow, BoxStart, ConverteData }