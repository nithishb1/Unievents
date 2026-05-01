import java.util.*;
class hello {
    public static void main(String[] args) {
        HashMap<Integer,Integer> mp=new HashMap<>();
        mp.put(1,2);
        mp.put(2,3);
        mp.put(3,3);
        System.out.println(mp);
        System.out.println(mp.get(1));
        for(var i:mp.keySet())
            System.out.println(i);
        for(var i:mp.values())
            System.out.println(i);
        for(var i:mp.entrySet())
            System.out.println(i);
        mp.remove(1);
        System.out.println(mp);


    }
}
