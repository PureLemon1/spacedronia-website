import os
import tkinter as tk
from tkinter import ttk
from datetime import datetime

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
IGNORED_DIRS = {".git", "__pycache__"}


class CodeConverterApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Universal File & Folder Aggregator")
        self.root.geometry("850x650")

        # In-memory VFS for instant searching
        self.file_data = {}
        self.dir_children = {}
        self.node_to_path = {}
        self.row_counter = 0

        self._scan_filesystem(SCRIPT_DIR)
        self._setup_ui()
        self._populate_tree()

    def _count_lines(self, filepath):
        """Fast line counter that skips abnormally large, binary, or unreadable files."""
        try:
            if os.path.getsize(filepath) > 2 * 1024 * 1024:  # Skip files larger than 2MB
                return "Large"
            
            # Detect binary files by looking for null bytes in the first chunk
            with open(filepath, "rb") as f_bin:
                chunk = f_bin.read(1024)
                if b'\x00' in chunk:
                    return "Binary"

            # If it is a text file, count the lines
            with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                return sum(1 for _ in f)
        except Exception:
            return "?"

    def _scan_filesystem(self, directory):
        """Scans the disk ONCE, counts lines, and caches structure in memory."""
        self.file_data[directory] = {'is_dir': True, 'checked': False}
        for root, dirs, files in os.walk(directory):
            dirs[:] = [d for d in dirs if d not in IGNORED_DIRS]

            children = []
            for d in dirs:
                path = os.path.join(root, d)
                self.file_data[path] = {'is_dir': True, 'checked': False}
                children.append(path)
            for f in files:
                path = os.path.join(root, f)
                lines = self._count_lines(path)
                self.file_data[path] = {'is_dir': False, 'checked': False, 'lines': lines}
                children.append(path)

            self.dir_children[root] = sorted(children, key=lambda x: (not self.file_data[x]['is_dir'], x.lower()))

    def _setup_ui(self):
        # Search Bar
        search_frame = tk.Frame(self.root, padx=10, pady=5)
        search_frame.pack(fill=tk.X)

        tk.Label(search_frame, text="🔍 Search:").pack(side=tk.LEFT)
        self.search_var = tk.StringVar()
        self.search_var.trace_add("write", lambda *args: self._populate_tree(self.search_var.get().lower().strip()))
        ttk.Entry(search_frame, textvariable=self.search_var).pack(side=tk.LEFT, fill=tk.X, expand=True, padx=5)

        # Treeview
        tree_frame = tk.Frame(self.root, padx=10, pady=5)
        tree_frame.pack(fill=tk.BOTH, expand=True)

        scroll_y = ttk.Scrollbar(tree_frame)
        scroll_y.pack(side=tk.RIGHT, fill=tk.Y)

        self.tree = ttk.Treeview(tree_frame, columns=("status", "filler"), yscrollcommand=scroll_y.set,
                                 selectmode="browse")
        self.tree.pack(fill=tk.BOTH, expand=True)
        scroll_y.config(command=self.tree.yview)

        self.tree.heading("#0", text=" Project Structure", anchor="w")
        self.tree.heading("status", text="Action", anchor="center")

        self.tree.column("#0", width=450, stretch=False)
        self.tree.column("status", width=120, stretch=False, anchor="center")
        self.tree.column("filler", stretch=True)

        self.tree.tag_configure("folder", background="#FFF9C4")
        self.tree.tag_configure("file_even", background="#E8F5E9")
        self.tree.tag_configure("file_odd", background="#FFFFFF")

        self.tree.bind("<Button-1>", self._on_click)
        self.tree.bind("<space>", lambda e: self._on_click(e, toggle_focus=True))

        # Bottom Controls
        bottom_frame = tk.Frame(self.root, padx=10, pady=10)
        bottom_frame.pack(fill=tk.X, side=tk.BOTTOM)

        self.copy_folders_var = tk.BooleanVar(value=False)
        ttk.Checkbutton(bottom_frame, text="📁 Generate ASCII Tree structure", variable=self.copy_folders_var).pack(
            anchor="w")

        self.include_files_var = tk.BooleanVar(value=False)
        ttk.Checkbutton(bottom_frame, text="   ↳ 📄 Include files in ASCII Tree", variable=self.include_files_var).pack(
            anchor="w")

        btn_frame = tk.Frame(bottom_frame)
        btn_frame.pack(fill=tk.X, pady=10)

        # Copy Button
        self.btn_copy = tk.Button(btn_frame, text="📋 Copy", bg="#2196F3", fg="white", font=("Arial", 10, "bold"))
        self.btn_copy.config(command=lambda b=self.btn_copy: self._convert_files(b, save=False))
        self.btn_copy.pack(side=tk.LEFT, fill=tk.X, expand=True, padx=(0, 5))

        # Save Button
        self.btn_save = tk.Button(btn_frame, text="💾 Save (and Copy)", bg="#4CAF50", fg="white", font=("Arial", 10, "bold"))
        self.btn_save.config(command=lambda b=self.btn_save: self._convert_files(b, save=True))
        self.btn_save.pack(side=tk.LEFT, fill=tk.X, expand=True, padx=(5, 0))

    def _populate_tree(self, filter_query=""):
        self.tree.delete(*self.tree.get_children())
        self.node_to_path.clear()
        self.row_counter = 0

        root_node = self.tree.insert("", "end", text=" 📁 Root", open=True, values=("  [ + ADD ]  ", ""),
                                     tags=("folder",))
        self.node_to_path[root_node] = SCRIPT_DIR
        self._add_cached_contents(root_node, SCRIPT_DIR, filter_query, bool(filter_query))
        self._update_tree_visuals(root_node)

    def _add_cached_contents(self, parent_node, parent_path, filter_query, auto_open):
        has_visible = False
        for path in self.dir_children.get(parent_path, []):
            item_name = os.path.basename(path)
            is_dir = self.file_data[path]['is_dir']

            if is_dir:
                dir_matches = bool(filter_query) and (filter_query in item_name.lower())
                self.row_counter += 1

                node = self.tree.insert(parent_node, "end", text=f" 📁 {item_name}",
                                        open=auto_open or dir_matches, values=("  [ + ADD ]  ", ""), tags=("folder",))
                self.node_to_path[node] = path

                child_visible = self._add_cached_contents(node, path, "" if dir_matches else filter_query, auto_open)
                if filter_query and not (child_visible or dir_matches):
                    self.tree.delete(node)
                    del self.node_to_path[node]
                else:
                    has_visible = True
            else:
                if filter_query and filter_query not in item_name.lower():
                    continue

                self.row_counter += 1
                row_tag = "file_even" if self.row_counter % 2 == 0 else "file_odd"
                
                # Format the line count output gracefully
                lines = self.file_data[path].get('lines', '?')
                if isinstance(lines, int):
                    lines_text = f"({lines} lines)"
                else:
                    lines_text = f"[{lines}]" # e.g. [Binary] or [Large]

                node = self.tree.insert(parent_node, "end", text=f" 📄 {item_name} {lines_text}",
                                        values=("  [ + ADD ]  ", ""), tags=(row_tag,))
                self.node_to_path[node] = path
                has_visible = True

        return has_visible

    def _on_click(self, event, toggle_focus=False):
        item = self.tree.focus() if toggle_focus else self.tree.identify_row(event.y)
        if not item or item not in self.node_to_path: return

        col = self.tree.identify_column(event.x) if not toggle_focus else "#1"
        path = self.node_to_path[item]

        if col == "#1":
            new_state = not self.file_data[path]['checked']
            self._set_state_recursive(path, new_state)
            self._update_tree_visuals(item)
            return "break"

        if col == "#0" and self.file_data[path]['is_dir']:
            self.tree.item(item, open=not self.tree.item(item, "open"))
            return "break"

    def _set_state_recursive(self, path, state):
        self.file_data[path]['checked'] = state
        if self.file_data[path]['is_dir']:
            for child in self.dir_children.get(path, []):
                self._set_state_recursive(child, state)

    def _update_tree_visuals(self, node_id):
        if node_id not in self.node_to_path: return
        is_checked = self.file_data[self.node_to_path[node_id]]['checked']

        self.tree.set(node_id, "status", "  [ ✓ ADDED ]  " if is_checked else "  [ + ADD ]  ")

        for child_id in self.tree.get_children(node_id):
            self._update_tree_visuals(child_id)

    def _generate_folder_tree(self, dir_path, valid_items, prefix=""):
        lines = []
        children = [c for c in self.dir_children.get(dir_path, []) if c in valid_items]
        for i, child in enumerate(children):
            is_last = (i == len(children) - 1)
            connector = "└── " if is_last else "├── "
            name = os.path.basename(child)

            if self.file_data[child]['is_dir']:
                lines.append(f"{prefix}{connector}{name}/")
                lines.extend(self._generate_folder_tree(child, valid_items, prefix + ("    " if is_last else "│   ")))
            else:
                lines.append(f"{prefix}{connector}{name}")
        return lines

    def _flash_button(self, button, text, bg_color):
        """Changes the button's visual state temporarily without using popups."""
        original_text = button.cget("text")
        original_bg = button.cget("bg")
        
        button.config(text=text, bg=bg_color)
        self.root.after(1500, lambda: button.config(text=original_text, bg=original_bg))

    def _convert_files(self, clicked_button, save=False):
        now = datetime.now()
        timestamp = f"{now.day}.{now.month}.{now.year} {now.strftime('%H%M')}"

        if self.copy_folders_var.get():
            include_files = self.include_files_var.get()

            valid_items = {
                p for p, d in self.file_data.items()
                if d['checked'] and p != SCRIPT_DIR and (d['is_dir'] or include_files)
            }

            checked_dirs = {p for p in valid_items if self.file_data[p]['is_dir']}
            if not checked_dirs: 
                self._flash_button(clicked_button, "❌ Select at least one folder!", "#F44336")
                return

            top_dirs = [d for d in checked_dirs if os.path.dirname(d) not in checked_dirs]
            output = []
            for d in top_dirs:
                output.append(f"{os.path.relpath(d, SCRIPT_DIR)}/")
                output.extend(self._generate_folder_tree(d, valid_items))
            output.append("")
            final_text = "\n".join(output).strip()
            file_prefix = "ASCII"

        else:
            checked_files = [p for p, d in self.file_data.items() if not d['is_dir'] and d['checked']]
            if not checked_files: 
                self._flash_button(clicked_button, "❌ Select at least one file!", "#F44336")
                return

            output = []
            for f in sorted(checked_files):
                # Using forward slashes for clean AI readability regardless of OS
                rel_path = os.path.relpath(f, SCRIPT_DIR).replace('\\', '/')
                
                output.append(f"\n\n// ==========================================\n")
                output.append(f"// FILE: {rel_path}\n")
                output.append(f"// ==========================================\n\n")

                # Check if we previously flagged this file as unreadable text
                file_status = self.file_data[f].get('lines')
                if file_status == "Binary":
                    output.append("// [Binary Image/Data File Skipped]\n")
                    continue
                elif file_status == "Large":
                    output.append("// [Large File (>2MB) Skipped]\n")
                    continue

                try:
                    with open(f, "r", encoding="utf-8", errors="replace") as infile:
                        output.append(infile.read())
                except Exception as e:
                    output.append(f"// Error reading file: {e}\n")
            
            final_text = "".join(output).strip()
            file_prefix = "CB"

        # Update Native Tkinter Clipboard
        self.root.clipboard_clear()
        self.root.clipboard_append(final_text)
        self.root.update()

        # Save to file if requested
        if save:
            out_path = os.path.join(SCRIPT_DIR, f"{file_prefix} {timestamp}.txt")
            with open(out_path, "w", encoding="utf-8") as f:
                f.write(final_text)

        # Give visual feedback that the action succeeded!
        self._flash_button(clicked_button, "✔ COPIED TO CLIPBOARD!", "#FF9800")


if __name__ == "__main__":
    root = tk.Tk()
    app = CodeConverterApp(root)
    root.mainloop()