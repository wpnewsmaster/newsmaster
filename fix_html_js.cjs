const fs = require('fs');
let content = fs.readFileSync('src/plugin-files.ts', 'utf8');

const regexJs = /const searchInput = document\.getElementById\("ainap-multi-search"\);[\s\S]*?if \(form\) {/;

const replacementJs = `const searchInput = document.getElementById("ainap-multi-search");
                                            const items = document.querySelectorAll(".ainap-multi-item");
                                            const checkboxes = document.querySelectorAll(".ainap-multi-checkbox");
                                            const errorMsg = document.getElementById("ainap-multi-error");
                                            const form = singleWrap.closest("form");
                                            
                                            const trigger = document.getElementById("ainap-multi-trigger");
                                            const dropdown = document.getElementById("ainap-multi-dropdown");
                                            const selectedText = document.getElementById("ainap-multi-selected-text");
                                            
                                            function updateSelectedText() {
                                                const checked = document.querySelectorAll(".ainap-multi-checkbox:checked");
                                                if (checked.length === 0) {
                                                    selectedText.textContent = "Select languages...";
                                                } else {
                                                    const names = Array.from(checked).map(cb => cb.nextElementSibling.textContent.split(' ')[0]);
                                                    selectedText.textContent = names.join(', ');
                                                }
                                            }
                                            
                                            if (trigger) {
                                                updateSelectedText();
                                                trigger.addEventListener("click", function(e) {
                                                    e.stopPropagation();
                                                    dropdown.style.display = dropdown.style.display === "none" ? "block" : "none";
                                                    if (dropdown.style.display === "block") {
                                                        searchInput.focus();
                                                    }
                                                });
                                                
                                                document.addEventListener("click", function(e) {
                                                    if (!document.getElementById("ainap-multi-dropdown-container").contains(e.target)) {
                                                        dropdown.style.display = "none";
                                                    }
                                                });
                                            }

                                            if (searchInput) {
                                                searchInput.addEventListener("input", function() {
                                                    const filter = this.value.toLowerCase();
                                                    items.forEach(item => {
                                                        const text = item.querySelector(".ainap-multi-name").textContent.toLowerCase();
                                                        item.style.display = text.includes(filter) ? "flex" : "none";
                                                    });
                                                });
                                            }

                                            checkboxes.forEach(cb => {
                                                cb.addEventListener("change", function() {
                                                    const checkedCount = document.querySelectorAll(".ainap-multi-checkbox:checked").length;
                                                    if (checkedCount > 2) {
                                                        this.checked = false;
                                                        errorMsg.textContent = "You can select up to 2 target languages.";
                                                        errorMsg.style.display = "block";
                                                        setTimeout(() => errorMsg.style.display = "none", 3000);
                                                    }
                                                    updateSelectedText();
                                                });
                                            });

                                            if (form) {`;

if(regexJs.test(content)) {
    content = content.replace(regexJs, replacementJs);
    fs.writeFileSync('src/plugin-files.ts', content);
    console.log('JS replacement successful');
} else {
    console.log('JS Regex not found');
}
